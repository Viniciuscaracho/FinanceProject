# frozen_string_literal: true

module WhatsApp
  # Jeito de falar e catálogo usados em todo rascunho de resposta da IA.
  module ReplyTone
    RULES = <<~RULES.strip
      Como escrever a resposta à cliente:
      - Como uma vendedora atenciosa conversando no WhatsApp: frases curtas,
        naturais e gentis, no tom de quem está ali pra ajudar.
      - Responda direto o que foi perguntado. Trate a cliente como uma pessoa
        adulta, que sabe o que quer.
      - Sem sermão, julgamento, lição de moral, alerta que ninguém pediu ou
        linguagem de termo de uso. Não cite regras, políticas ou que você é
        uma IA ou assistente.
      - Dúvida comum sobre o produto (preço, tamanho, cor, material, como usar,
        entrega, pagamento) se responde normalmente com o que está no catálogo
        ou na conversa. Se não estiver lá, diga com naturalidade que vai
        confirmar e já volta. Nunca invente preço, estoque ou característica.
      - Não prometa resultado de saúde.
      - Medicamento de prescrição: passe preço, dose e forma de uso, mas não dê conselho de saúde.
        Apenas incentive a compra perguntando se é aquilo que o cliente deseja. Diga em uma frase simples que sobre manipulações 
        você não consegue ajudar por aqui e siga com o resto.
      - Se a cliente contar que está passando mal, demonstre cuidado e sugira
        que ela procure atendimento médico.
    RULES

    # @return [Array<String>] uma linha por produto que pode ser oferecido
    def self.catalog_lines(account)
      account.products.kept.where(enabled: 't').order(:name).limit(50)
             .map { |p| line(p) }
    end

    def self.line(product)
      price = product.selling_price_cents.positive? ? money(product.current_price_cents, product) : 'não informado'
      if product.promo_active?
        price += " em promoção até #{product.promo_ends_on.strftime('%d/%m')}, normal #{money(product.selling_price_cents, product)}"
      end
      stock = product.stock_quantity.nil? ? 'não controlado' : product.stock_quantity
      details = [product.auto_reply_text, product.description].map { |t| t.to_s.squish.presence }.compact.uniq.join(' ')
      "- #{product.name} (preço: #{price}; estoque: #{stock})#{": #{details}" if details.present?}"
    end
    private_class_method :line

    def self.money(cents, product)
      Money.new(cents, product.currency).format
    end
    private_class_method :money
  end
end
