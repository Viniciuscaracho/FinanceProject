# frozen_string_literal: true

module WhatsApp
  # Usa IA com visão pra reconhecer se uma imagem recebida num grupo parece
  # um comprovante de pagamento (print de PIX/transferência) e, se sim,
  # tenta ler o valor. Só SINALIZA — nunca confirma venda nem mexe em
  # estoque/financeiro sozinho. Quem confirma (produto + quantidade) é a
  # vendedora, via Api::V1::WhatsappGroupMessagesController#confirm_sale.
  class ReceiptDetectorService
    PROMPT = <<~PROMPT.strip
      Você analisa imagens recebidas num grupo de WhatsApp de vendas e identifica
      se a imagem é um comprovante de pagamento (print de PIX, transferência
      bancária ou recibo). Seja conservador — na dúvida, diga que não é.

      Responda APENAS em JSON válido, sem texto fora do JSON:
      { "is_receipt": true ou false, "amount_cents": valor em centavos (número) ou null }
    PROMPT

    def self.call(account:, base64:, mimetype:)
      new(account, base64, mimetype).call
    end

    def initialize(account, base64, mimetype)
      @account  = account
      @base64   = base64
      @mimetype = mimetype
    end

    def call
      response = ::Coaching::AnthropicClient.new('ReceiptDetector').chat(
        system:     PROMPT,
        messages:   [{ role: 'user', content: content_blocks }],
        max_tokens: 200,
        account_id: @account.id
      )

      parse(response)
    end

    private

    def content_blocks
      [
        { type: 'image', source: { type: 'base64', media_type: @mimetype, data: @base64 } },
        { type: 'text', text: 'Essa imagem é um comprovante de pagamento? Responda só o JSON pedido.' }
      ]
    end

    def parse(response)
      fallback = { is_receipt: false, amount_cents: nil }
      return fallback if response.blank?

      clean = response.gsub(/\A```(?:json)?\s*/, '').gsub(/\s*```\z/, '').strip
      data  = JSON.parse(clean)

      { is_receipt: data['is_receipt'] == true, amount_cents: data['amount_cents']&.to_i }
    rescue JSON::ParserError
      fallback
    end
  end
end
