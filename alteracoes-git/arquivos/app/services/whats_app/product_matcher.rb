# frozen_string_literal: true

module WhatsApp
  # Casa o texto de uma mensagem com um produto do catálogo (Product) por
  # palavra-chave ou nome. Determinístico de propósito — segue a mesma regra
  # do resto do projeto: regra simples sempre que possível, IA só onde
  # realmente precisa. Se palavra-chave não bastar pra pegar variações de
  # como as clientes perguntam, isso evolui pra IA depois — não é essa a
  # camada que decide fechar venda nem enviar nada, só marca o assunto.
  class ProductMatcher
    def self.call(account, text)
      return nil if text.blank?

      normalized = normalize(text)

      account.products.detect do |product|
        (product.keywords + [product.name]).any? do |term|
          term.present? && normalized.include?(normalize(term))
        end
      end
    end

    def self.normalize(text)
      I18n.transliterate(text.to_s.downcase)
    end
  end
end
