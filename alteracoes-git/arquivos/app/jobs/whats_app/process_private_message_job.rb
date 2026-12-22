# frozen_string_literal: true

module WhatsApp
  # Ingestão de mensagens privadas recebidas no número de vendas da conta —
  # a base do atendente de IA no privado (tira dúvida do catálogo e conduz a
  # venda). Só roda quando WhatsappConfig#sales_assistant_enabled está
  # ligado; do contrário a conta segue exatamente no fluxo antigo
  # (agendamento/coaching), sem nenhuma mudança de comportamento.
  #
  # Fluxo:
  #   1. Dedup por wamid
  #   2. Resolve/cria a WhatsappConversation (por telefone) e o Contact
  #   3. Classifica o tipo da mensagem (texto/áudio/imagem/outro) e, se
  #      áudio, baixa + transcreve (Whisper)
  #   4. Persiste WhatsappConversationMessage
  #
  # Nunca responde nem envia nada — essa é só a camada de leitura. A IA entra
  # sob demanda, via WhatsApp::ConversationDraftService, pra rascunhar a
  # próxima resposta. Quem aprova e envia é sempre a vendedora.
  class ProcessPrivateMessageJob < ApplicationJob
    queue_as :default

    def perform(account_id:, message_key:, message_body:, from:, push_name: nil)
      account = Account.find_by(id: account_id)
      return unless account
      return unless account.whatsapp_config&.sales_assistant_enabled?

      wamid = message_key['id'].presence
      return if wamid && WhatsappConversationMessage.exists?(account_id: account_id, wamid: wamid)

      phone = from.to_s.gsub(/\D/, '')
      return if phone.blank?

      from_me      = ActiveModel::Type::Boolean.new.cast(message_key['fromMe'])
      conversation = find_or_create_conversation(account, phone, push_name)
      contact      = from_me ? nil : resolve_or_create_contact(account, phone, push_name)
      conversation.update_columns(contact_id: contact.id) if contact && conversation.contact_id.nil?

      type, body = classify_message(account, message_key, message_body)
      product    = ::WhatsApp::ProductMatcher.call(account, body)

      ActsAsTenant.with_tenant(account) do
        WhatsappConversationMessage.create!(
          account:               account,
          whatsapp_conversation: conversation,
          product:               product,
          from_me:               from_me,
          message_type:          type,
          body:                  body,
          wamid:                 wamid,
          received_at:           Time.current,
          raw:                   { key: message_key, message: message_body }
        )
      end

      conversation.update_columns(last_message_at: Time.current)
    rescue ActiveRecord::RecordNotUnique
      nil # corrida: outro worker já gravou essa mensagem (mesmo wamid)
    rescue StandardError => e
      Rails.logger.error "[WhatsApp::ProcessPrivateMessageJob] #{e.class}: #{e.message}"
    end

    private

    def find_or_create_conversation(account, phone, push_name)
      ActsAsTenant.with_tenant(account) do
        conversation = WhatsappConversation.find_or_create_by!(account: account, phone: phone)
        conversation.update_columns(push_name: push_name) if push_name.present? && conversation.push_name.blank?
        conversation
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

    # Reaproveita o medidor de créditos de IA já usado pelo coaching e pelos
    # grupos — mesma chamada ao Whisper, mesmo custo, mesmo saldo por conta.
    def transcribe_audio(account, message_key, message_body)
      credits = ::Coaching::CreditsService.for(account)
      unless credits.enough?
        Rails.logger.warn "[WhatsApp::ProcessPrivateMessageJob] Créditos esgotados na conta ##{account.id} — áudio privado não transcrito"
        return nil
      end

      media = WhatsApp::EvolutionApiClient.download_media(
        account:      account,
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
      credits.debit_audio!(description: 'Áudio privado transcrito') if transcript.present?
      transcript
    end

    # Casamento por telefone: todo remetente novo no privado é, por padrão,
    # uma cliente em potencial (mesma regra usada nos grupos).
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
