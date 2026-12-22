# frozen_string_literal: true

module WhatsApp
  # Envio para a cliente de uma conversa privada, pelo canal em que ela
  # escreveu por último, com o registro no histórico.
  class ConversationSender
    def initialize(conversation)
      @conversation = conversation
      @account      = conversation.account
    end

    # Responde sempre pelo número em que a conversa acontece.
    def official_number
      number = @conversation.whatsapp_number
      number if number&.cloud? && number.active?
    end

    def last_inbound_message
      @conversation.whatsapp_conversation_messages.where(from_me: false).order(:received_at).last
    end

    def cloud_message?(message)
      message&.raw&.dig('key', 'channel') == 'cloud'
    end

    # Mesma regra usada no envio pros grupos (WhatsappConfig#allowed_hours_*).
    def within_allowed_hours?
      config = @account.whatsapp_config
      return true unless config

      # O servidor roda em UTC; o horário configurado é o de Brasília.
      hour = Time.current.in_time_zone('America/Sao_Paulo').hour
      hour >= config.allowed_hours_start && hour < config.allowed_hours_end
    end

    # Legenda de imagem no WhatsApp.
    MAX_CAPTION = 1024

    # Envia o texto e a imagem cadastrados, sem alterar nada; intro, se houver,
    # vai antes, na mesma mensagem.
    def quick_reply(reply, intro: nil, creative: nil)
      body = [intro, reply.body].compact_blank.join("\n\n")
      body = reply.body.to_s if reply.image.attached? && body.length > MAX_CAPTION
      raw = { 'quick_reply_title' => reply.title }
      # A imagem da própria resposta vale mais que o criativo.
      return with_creative(body, creative, raw: raw) unless reply.image.attached?

      result = deliver(reply, body: body)
      return result unless result[:success]

      log("[imagem: #{reply.title}] #{body}".strip, raw: raw)
      result
    end

    # Texto automático, com o criativo como imagem quando o texto cabe na
    # legenda. Se a imagem falhar, o texto sai sozinho.
    def with_creative(body, creative, raw:)
      if creative && body.length <= MAX_CAPTION
        result = deliver(creative, body: body)
        if result[:success]
          log("[imagem: #{creative.title}] #{body}".strip, raw: raw.merge('creative_id' => creative.id))
          return result
        end
      end

      result = text(body)
      log(body, raw: raw) if result[:success]
      result
    end

    # Qualquer registro com body e image anexada: a imagem leva o texto como legenda.
    def deliver(record, body: record.body)
      record.image.attached? ? image(record, body) : text(body)
    end

    def text(body)
      last_inbound = last_inbound_message

      unless official_number && cloud_message?(last_inbound)
        return WhatsApp::EvolutionApiClient.send_message(account: @account, phone: @conversation.phone, message: body)
      end
      return window_closed if window_closed?(last_inbound)

      cloud_result(WhatsApp::CloudApiClient.send_text_message(to: @conversation.phone, body: body, **credentials))
    end

    def log(body, raw: {})
      ActsAsTenant.with_tenant(@account) do
        WhatsappConversationMessage.create!(
          account: @account, whatsapp_conversation: @conversation, from_me: true,
          message_type: 'text', body: body, raw: raw, received_at: Time.current
        )
      end
    rescue StandardError => e
      Rails.logger.error "[WhatsApp::ConversationSender] falha ao registrar envio: #{e.class}: #{e.message}"
    end

    private

    def image(reply, body)
      last_inbound = last_inbound_message
      file = { bytes: reply.image.download, mime_type: reply.image.content_type }

      unless official_number && cloud_message?(last_inbound)
        return WhatsApp::EvolutionApiClient.send_image(
          account: @account, phone: @conversation.phone, caption: body, **file
        )
      end
      return window_closed if window_closed?(last_inbound)

      cloud_result(WhatsApp::CloudApiClient.send_image_message(
                     to: @conversation.phone, caption: body, **credentials, **file
                   ))
    end

    def credentials
      { phone_number_id: official_number.external_id, access_token: official_number.token }
    end

    # A Meta só permite texto livre até 24h após a última mensagem da cliente.
    def window_closed?(last_inbound)
      last_inbound.received_at < 24.hours.ago
    end

    def window_closed
      { success: false, error: 'Passaram 24h da última mensagem da cliente; a Meta só permite modelo aprovado' }
    end

    def cloud_result(sent)
      { success: sent, error: ('Falha ao enviar pelo número oficial' unless sent) }
    end
  end
end
