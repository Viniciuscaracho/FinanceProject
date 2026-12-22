# frozen_string_literal: true

module WhatsApp
  class EventHandler
    def self.call(account:, contact:, event:, resource: nil)
      return unless contact&.cell_phone_number.present?

      config = account.whatsapp_config

      # Conta que nunca configurou o WhatsApp não dispara mensagens automáticas.
      return unless config

      # Bot próprio configurado e desligado = a conta não quer envios. Uma config
      # sem credenciais (criada só ao abrir a tela) continua usando a plataforma.
      return if !config.enabled? && config.evolution_api_url.present?

      account_bot = config.enabled?
      platform_bot = WhatsApp::EvolutionApiClient.platform_configured?

      # Nenhum canal disponível
      return unless account_bot || platform_bot

      # Se a conta tem config explícita, respeita suas automações
      return if !config.automation_enabled?(event)

      return unless StateValidator.valid?(event, resource)

      key = idempotency_key(account, contact, event, resource)
      return if WhatsappMessage.exists?(idempotency_key: key)

      body       = TemplateRenderer.render(event, resource, contact)
      send_at    = Scheduler.next_slot(account, contact)
      message = WhatsappMessage.create!(
        account:         account,
        contact:         contact,
        event_type:      event.to_s,
        channel:         'bot',
        status:          'pending',
        idempotency_key: key,
        body:            body,
        scheduled_for:   send_at,
        reference:       resource
      )

      WhatsApp::SenderJob.set(wait_until: send_at).perform_later(message.id)

      message
    rescue ActiveRecord::RecordNotUnique
      # race condition: outra thread criou com a mesma idempotency_key
      nil
    end

    def self.idempotency_key(account, contact, event, resource)
      resource_part = resource ? "#{resource.class.name}-#{resource.id}" : "nil"
      "#{account.id}-#{contact.id}-#{event}-#{resource_part}"
    end
  end
end
