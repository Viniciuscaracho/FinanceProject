# frozen_string_literal: true

module WhatsApp
  # Primeira abordagem: a IA escreve a saudação e o link da loja entra pelo
  # código. A mensagem da cliente não vai para a IA.
  class Greeting
    FALLBACK = 'Oi! Tudo bem? Quais são as suas dúvidas?'

    SYSTEM = <<~PROMPT
      Escreva a primeira mensagem de WhatsApp de uma loja para uma cliente que acabou de chamar.
      Cumprimente e pergunte quais são as dúvidas dela, em no máximo 2 frases curtas, em português do Brasil.
      Responda somente com a mensagem.
    PROMPT

    def self.call(account, conversation)
      new(account, conversation).call
    end

    def initialize(account, conversation)
      @account      = account
      @conversation = conversation
    end

    def call
      [opening, store_line].compact.join("\n\n")
    end

    private

    def opening
      name = @conversation.push_name.to_s.squish.first(40)
      text = ::Coaching::AnthropicClient.new('WhatsAppGreeting').chat(
        system: SYSTEM, messages: [{ role: 'user', content: "Nome no WhatsApp da cliente: #{name.presence || 'desconhecido'}" }],
        max_tokens: 120, account_id: @account.id
      ).to_s.strip

      text.blank? || text.match?(%r{https?://|www\.}i) ? FALLBACK : text
    end

    def store_line
      store = Storefront.find_by(account_id: @account.id)
      return unless store&.open?

      "Veja nossos produtos: #{ENV.fetch('FRONTEND_URL', 'http://localhost:5173')}/loja/#{store.slug}"
    end
  end
end
