# frozen_string_literal: true

module WhatsApp
  # Envio automático: quando a IA reconhece o assunto (QuickReplyAgent), a
  # cliente recebe a resposta cadastrada, sem alteração, precedida de uma frase
  # curta da IA (LeadIn). Se não reconhece e é o
  # começo da conversa, recebe a saudação (Greeting). No resto, nada sai.
  # Com o assistente ligado (automations['auto_reply_assistant']), o que não for
  # reconhecido é respondido pela IA (Assistant).
  class AutoQuickReply
    # Não repete a mesma resposta em seguida (evita conversa entre robôs).
    REPEAT_WINDOW = 10.minutes
    # Depois desse tempo sem falarmos com a cliente, a conversa começa de novo.
    GREETING_WINDOW = 24.hours
    # Intervalo mínimo entre dois avisos do assistente virtual.
    FALLBACK_WINDOW = 1.hour

    # Teto de respostas do assistente por hora (evita conversa sem fim entre robôs).
    ASSISTANT_HOURLY_LIMIT = 20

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
        @account.whatsapp_config&.auto_quick_reply? && allowed_number? && @sender.within_allowed_hours?
    end

    # Com automations['auto_reply_numbers'] preenchido, só esses números da
    # conta (os que recebem a mensagem) respondem sozinhos.
    def allowed_number?
      only = @account.whatsapp_config.automations&.dig('auto_reply_numbers')
      only.nil? || only.include?(@conversation.whatsapp_number&.display_phone)
    end

    def reply_once
      return if newer_messages?

      replies = @account.quick_replies.with_attached_image.order(:title).to_a
      replies.reject! { |r| Array(setting('auto_reply_skip')).include?(r.title) }
      # Só a mensagem que chegou: perguntas antigas sem resposta confundem a escolha.
      picked = QuickReplyAgent.new(@conversation, replies, question: [@message.body]).call
      reply = picked.replies.first if picked.source == 'ai'
      # Com o assistente ligado, palavra-chave cadastrada vale mais que improviso.
      reply ||= QuickReply.matching(replies, @message.body).first if setting('auto_reply_assistant')
      # A cliente pode ter escrito de novo enquanto a IA pensava.
      return if newer_messages?
      return converse(replies) || unrecognized if reply.nil?

      return if recently_sent?(reply)

      intro = LeadIn.call(@conversation, @message.body, reply)
      creative = pick_creative unless reply.image.attached?
      return if newer_messages?

      @sender.quick_reply(reply, intro: intro, creative: creative)
    end

    # true quando não cabe mais nada; nil deixa seguir para a saudação/aviso.
    def converse(replies)
      return unless setting('auto_reply_assistant')
      return true if @conversation.whatsapp_conversation_messages
                                  .where(from_me: true, created_at: 1.hour.ago..)
                                  .where("raw ->> 'assistant' = 'true'").count >= ASSISTANT_HOURLY_LIMIT

      body = Assistant.new(@conversation, replies).call
      return if body.nil?
      creative = pick_creative
      return true if newer_messages?

      @sender.with_creative(body, creative, raw: { 'assistant' => true })
      true
    end

    # Com texto do assistente configurado, ele substitui a saudação.
    def unrecognized
      text = setting('auto_reply_fallback')
      return greet if text.blank?
      return if @conversation.whatsapp_conversation_messages
                             .where(from_me: true, created_at: FALLBACK_WINDOW.ago..)
                             .where("raw ->> 'fallback' = 'true'").exists?

      @sender.log(text, raw: { 'fallback' => true }) if @sender.text(text)[:success]
    end

    def setting(key)
      @account.whatsapp_config.automations&.dig(key)
    end

    def greet
      return if recently_contacted?

      body = Greeting.call(@account, @conversation)
      creative = pick_creative
      return if newer_messages?

      @sender.with_creative(body, creative, raw: { 'greeting' => true })
    end

    def pick_creative
      CreativePicker.call(@conversation, @message.body)
    end

    def recently_contacted?
      @conversation.whatsapp_conversation_messages.where(from_me: true, created_at: GREETING_WINDOW.ago..).exists?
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
