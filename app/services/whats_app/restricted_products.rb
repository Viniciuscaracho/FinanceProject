# frozen_string_literal: true

module WhatsApp
  # Medicamentos injetáveis de prescrição ou sem registro: a plataforma não
  # redige oferta nem registra venda deles.
  module RestrictedProducts
    PATTERN = /\b(tirzepatid[ae]|tirze|mounjaro|mon?jaur?o|zepbound|semaglutid[ae]|ozempic|wegovy|rybelsus|
                  retatrutid[ae]|reta(?=\s*\d+\s*mg)|(?:\A|(?<=\btem\s)|(?<=\bquero\s)|(?<=\bda\s)|(?<=\bde\s))reta(?=\s*(?:[?!.,]|\z))|liraglutid[ae]|saxenda|victoza|dulaglutid[ae]|trulicity)\b/x.freeze

    # Resposta curta e sem sermão. A cliente é tratada como qualquer outra.
    NOTICE = 'Oi! Sobre esse item eu não consigo te ajudar por aqui. ' \
             'Se quiser ver outra coisa, é só me falar 😊'

    UNWELL_NOTICE = 'Poxa, sinto muito que você não esteja bem. ' \
                    'Vale procurar um atendimento médico o quanto antes, tá? Melhoras 💛'

    UNWELL = /passando mal|passei mal|me sentindo mal|vomit|enjoo|enjoad|desmai|tontur|falta de ar|dor forte|muita dor/.freeze

    def self.reply_for(texts)
      said = I18n.transliterate(texts.compact.join(' ').downcase)
      said.match?(UNWELL) ? UNWELL_NOTICE : NOTICE
    end

    def self.match?(*texts)
      texts.flatten.compact.any? { |t| I18n.transliterate(t.to_s.downcase).match?(PATTERN) }
    end

    def self.product?(product)
      match?(product.name, product.keywords, product.auto_reply_text)
    end
  end
end
