# frozen_string_literal: true

module WhatsApp
  # Roda a cada minuto (config/sidekiq_scheduler.yml). Fora do horário de envio
  # da conta, a mensagem continua pendente e sai quando o horário abrir.
  class ScheduledMessagesJob < ApplicationJob
    queue_as :default

    def perform
      ActsAsTenant.without_tenant { ScheduledMessage.due.includes(:account).to_a }.each do |scheduled|
        ActsAsTenant.with_tenant(scheduled.account) { deliver(scheduled) }
      rescue StandardError => e
        Rails.logger.error "[WhatsApp::ScheduledMessagesJob] ##{scheduled.id}: #{e.class}: #{e.message}"
      end
    end

    private

    def deliver(scheduled)
      conversations = scheduled.account.whatsapp_conversations.where(id: scheduled.conversation_ids).to_a
      return if conversations.first && !ConversationSender.new(conversations.first).within_allowed_hours?
      return unless scheduled.claim!

      errors = conversations.filter_map { |conversation| send_to(conversation, scheduled) }
      scheduled.update_columns(
        last_sent_count:   conversations.size - errors.size,
        last_failed_count: errors.size,
        last_error:        errors.first&.truncate(250)
      )
    end

    # Devolve o motivo da falha, ou nil se enviou.
    def send_to(conversation, scheduled)
      sender = ConversationSender.new(conversation)
      result = sender.deliver(scheduled)
      return result[:error].to_s unless result[:success]

      body = scheduled.image.attached? ? "[imagem: #{scheduled.title}] #{scheduled.body}".strip : scheduled.body
      sender.log(body, raw: { 'scheduled' => true })
      nil
    rescue StandardError => e
      "#{e.class}: #{e.message}"
    end
  end
end
