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

      hour = Time.current.hour
      hour >= config.allowed_hours_start && hour < config.allowed_hours_end
    end

    # Envia o texto e a imagem cadastrados, sem alterar nada.
    def quick_reply(reply)
      result = reply.image.attached? ? image(reply) : text(reply.body)
      return result unless result[:success]

      log(reply.image.attached? ? "[imagem: #{reply.title}] #{reply.body}".strip : reply.body,
          raw: { 'quick_reply_title' => reply.title })
      result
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

    def image(reply)
      last_inbound = last_inbound_message
      file = { bytes: reply.image.download, mime_type: reply.image.content_type }

      unless official_number && cloud_message?(last_inbound)
        return WhatsApp::EvolutionApiClient.send_image(
          account: @account, phone: @conversation.phone, caption: reply.body, **file
        )
      end
      return window_closed if window_closed?(last_inbound)

      cloud_result(WhatsApp::CloudApiClient.send_image_message(
                     to: @conversation.phone, caption: reply.body, **credentials, **file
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
