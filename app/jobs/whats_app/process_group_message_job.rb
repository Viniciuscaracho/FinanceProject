# frozen_string_literal: true

module WhatsApp
  # Ingestão de mensagens de grupos do WhatsApp (venda via grupo).
  #
  # Fluxo:
  #   1. Dedup por wamid (key.id)
  #   2. Resolve/cria o registro do WhatsappGroup — opt-in por grupo: todo
  #      grupo novo entra "visto mas não monitorado" (monitored: false) até a
  #      vendedora confirmar no painel que é um dos grupos de venda dela. Sem
  #      isso, conteúdo de qualquer grupo pessoal do número conectado seria
  #      lido sem consentimento.
  #   3. Resolve/cria o Contact do remetente por telefone (participant)
  #   4. Classifica o tipo da mensagem (texto/áudio/imagem/outro) e, se
  #      áudio, baixa + transcreve (Whisper)
  #   5. Persiste WhatsappGroupMessage
  #
  # Nunca responde nem envia nada — essa é só a camada de leitura. A IA entra
  # sob demanda, via WhatsApp::GroupSummaryService, para gerar o resumo pra
  # vendedora se situar. Quem responde no grupo é ela, pelo próprio WhatsApp.
  class ProcessGroupMessageJob < ApplicationJob
    queue_as :default

    def perform(account_id:, group_jid:, message_key:, message_body:, push_name: nil)
      account = Account.find_by(id: account_id)
      return unless account

      # "account" é quem recebeu o webhook. Se o grupo foi liberado pra uma
      # cliente, daqui em diante tudo (catálogo, contatos, créditos) é dela.
      source = account
      shared = ActsAsTenant.without_tenant do
        WhatsappGroup.visible.find_by(shared_by_account_id: source.id, group_jid: group_jid)
      end
      account    = shared.account if shared
      account_id = account.id

      wamid = message_key['id'].presence
      return if wamid && WhatsappGroupMessage.exists?(account_id: account_id, wamid: wamid)

      group = shared || find_or_create_group(account, group_jid)
      ::WhatsApp::FetchGroupNameJob.perform_later(group.id) if group.previously_new_record?
      return unless group.monitored?

      participant  = message_key['participant'].presence || group_jid
      from_me      = ActiveModel::Type::Boolean.new.cast(message_key['fromMe'])
      sender_phone = participant.split('@').first
      @media_account = source

      # Em grupo liberado, o "fromMe" é o número do admin: pra cliente não é
      # "Você" nem um contato dela.
      admin_message = group.shared? && from_me
      if admin_message
        from_me   = false
        push_name = 'Orbi'
      end

      type, body = classify_message(account, message_key, message_body)
      contact    = from_me || admin_message ? nil : resolve_or_create_contact(account, sender_phone, push_name)
      product    = ::WhatsApp::ProductMatcher.call(account, body)
      receipt    = type == 'image' ? detect_receipt(account, message_key, message_body) : nil

      message = ActsAsTenant.with_tenant(account) do
        WhatsappGroupMessage.create!(
          account:               account,
          whatsapp_group:        group,
          contact:               contact,
          product:               product,
          sender_jid:            participant,
          sender_phone:          sender_phone,
          sender_push_name:      push_name,
          from_me:               from_me,
          message_type:          type,
          body:                  body,
          wamid:                 wamid,
          received_at:           Time.current,
          is_potential_receipt:  receipt&.dig(:is_receipt) || false,
          detected_amount_cents: receipt&.dig(:amount_cents),
          raw:                   { key: message_key, message: message_body }
        )
      end

      attach_receipt_media(message, receipt) if receipt&.dig(:is_receipt)

      group.update_columns(last_message_at: Time.current)
    rescue ActiveRecord::RecordNotUnique
      nil # corrida: outro worker já gravou essa mensagem (mesmo wamid)
    rescue StandardError => e
      Rails.logger.error "[WhatsApp::ProcessGroupMessageJob] #{e.class}: #{e.message}"
    end

    private

    def find_or_create_group(account, group_jid)
      ActsAsTenant.with_tenant(account) do
        WhatsappGroup.find_or_create_by!(account: account, group_jid: group_jid)
      end
    end

    def classify_message(account, message_key, message_body)
      if message_body['conversation'].present?
        ['text', message_body['conversation']]
      elsif message_body.dig('extendedTextMessage', 'text').present?
        ['text', message_body.dig('extendedTextMessage', 'text')]
      elsif message_body['audioMessage'].present?
        ['audio', transcribe_audio(account, message_key, message_body)]
      elsif message_body['imageMessage'].present?
        ['image', message_body.dig('imageMessage', 'caption')]
      elsif message_body['videoMessage'].present?
        ['video', message_body.dig('videoMessage', 'caption')]
      elsif message_body['documentMessage'].present?
        ['document', message_body.dig('documentMessage', 'fileName')]
      else
        ['other', nil]
      end
    end

    # Reaproveita o medidor de créditos de IA já usado pelo coaching — mesma
    # chamada ao Whisper, mesmo custo. Evita transcrição sem limite em grupos
    # de alto volume. Pode ganhar um plano próprio para a vertical de vendas
    # mais adiante; por ora é o mesmo saldo por conta.
    def transcribe_audio(account, message_key, message_body)
      credits = ::Coaching::CreditsService.for(account)
      unless credits.enough?
        Rails.logger.warn "[WhatsApp::ProcessGroupMessageJob] Créditos esgotados na conta ##{account.id} — áudio de grupo não transcrito"
        return nil
      end

      media = WhatsApp::EvolutionApiClient.download_media(
        account:      @media_account,
        message_key:  message_key,
        message_body: message_body
      )
      return nil unless media

      audio_file = AudioFileWrapper.new(
        Base64.decode64(media[:base64]),
        media[:mimetype],
        media[:filename]
      )

      transcript = ::Coaching::TranscribeAudioService.new(audio_file).call
      credits.debit_audio!(description: 'Áudio de grupo transcrito') if transcript.present?
      transcript
    end

    # Baixa a imagem e pergunta pra IA (com visão) se parece um comprovante
    # de pagamento. Só sinaliza — nunca confirma venda nem mexe em
    # estoque/financeiro sozinho (isso é só no confirm_sale, pela vendedora).
    def detect_receipt(account, message_key, message_body)
      credits = ::Coaching::CreditsService.for(account)
      unless credits.enough?
        Rails.logger.warn "[WhatsApp::ProcessGroupMessageJob] Créditos esgotados na conta ##{account.id} — imagem não analisada"
        return nil
      end

      media = WhatsApp::EvolutionApiClient.download_media(
        account:      @media_account,
        message_key:  message_key,
        message_body: message_body
      )
      return nil unless media

      result = ::WhatsApp::ReceiptDetectorService.call(account: account, base64: media[:base64], mimetype: media[:mimetype])
      credits.debit_audio!(description: 'Imagem de grupo analisada (comprovante)') if result[:is_receipt]
      result.merge(media: media)
    rescue StandardError => e
      Rails.logger.error "[WhatsApp::ProcessGroupMessageJob] falha ao detectar comprovante: #{e.class}: #{e.message}"
      nil
    end

    # Guarda a imagem anexada só quando ela parece um comprovante — pra
    # vendedora poder conferir visualmente antes de confirmar a venda, sem
    # guardar toda imagem trocada no grupo sem necessidade.
    def attach_receipt_media(message, receipt)
      media = receipt[:media]
      return unless media

      io = StringIO.new(Base64.decode64(media[:base64]))
      message.media.attach(io: io, filename: media[:filename].presence || 'comprovante.jpg', content_type: media[:mimetype])
      message.media.attachment&.update_column(:account_id, message.account_id)
    rescue StandardError => e
      Rails.logger.error "[WhatsApp::ProcessGroupMessageJob] falha ao anexar comprovante: #{e.class}: #{e.message}"
    end

    # Casamento por telefone (não por nome fuzzy, diferente do coaching):
    # em grupo de vendas cada participante tem telefone na própria jid, e
    # todo remetente novo é, por padrão, um cliente em potencial.
    def resolve_or_create_contact(account, phone, push_name)
      digits = phone.to_s.gsub(/\D/, '')
      return nil if digits.blank?

      ActsAsTenant.with_tenant(account) do
        suffix  = digits.last(8)
        contact = account.contacts.find_by(
          "REGEXP_REPLACE(cell_phone_number, '[^0-9]', '', 'g') LIKE ?", "%#{suffix}"
        )
        contact || account.contacts.create!(
          contact_type:      :customer,
          person_type:       :natural,
          first_name:        push_name.presence || "Cliente #{digits.last(4)}",
          cell_phone_number: digits
        )
      end
    end

    AudioFileWrapper = Struct.new(:_bytes, :content_type, :original_filename) do
      def read
        _bytes
      end
    end
  end
end
