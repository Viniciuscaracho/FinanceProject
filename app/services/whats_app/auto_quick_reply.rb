# frozen_string_literal: true

module WhatsApp
  # Envio automático: a IA só escolhe o tópico (QuickReplyAgent) e a cliente
  # recebe a resposta cadastrada, sem alteração. Sem escolha da IA, nada sai.
  class AutoQuickReply
    # Não repete a mesma resposta em seguida (evita conversa entre robôs).
    REPEAT_WINDOW = 10.minutes

    def self.call(message)
      new(message).call
    end

    def initialize(message)
      @message      = message
      @conversation = message.whatsapp_conversation
      @account      = message.account
      @sender       = ConversationSender.new(@conversation)
    end

    def call
      return unless enabled?

      ActsAsTenant.with_tenant(@account) do
        # Uma por vez em cada conversa. NO KEY UPDATE deixa novas mensagens entrarem.
        @conversation.with_lock('FOR NO KEY UPDATE') { reply_once }
      end
    end

    private

    def enabled?
      !@message.from_me? && @message.body.present? &&
        @account.whatsapp_config&.auto_quick_reply? && @sender.within_allowed_hours?
    end

    def reply_once
      return if newer_messages?

      replies = @account.quick_replies.with_attached_image.order(:title).to_a
      picked = QuickReplyAgent.new(@conversation, replies).call
      reply = picked.replies.first if picked.source == 'ai'
      # A cliente pode ter escrito de novo enquanto a IA pensava.
      return if reply.nil? || newer_messages? || recently_sent?(reply)

      @sender.quick_reply(reply)
    end

    # Já houve resposta ou chegou outra mensagem, que terá o próprio job.
    def newer_messages?
      @conversation.whatsapp_conversation_messages.where('id > ?', @message.id).exists?
    end

    def recently_sent?(reply)
      @conversation.whatsapp_conversation_messages
                   .where(from_me: true, created_at: REPEAT_WINDOW.ago..)
                   .where("raw ->> 'quick_reply_title' = ?", reply.title)
                   .exists?
    end
  end
end
