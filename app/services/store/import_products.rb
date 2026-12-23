# frozen_string_literal: true

module Store
  # Grava no catálogo o que a vendedora confirmou. Tudo ou nada: um item
  # inválido levanta RecordInvalid e nenhum é salvo.
  class ImportProducts
    def self.call(account:, items:, creative: nil)
      new(account, creative).call(items.first(CreativeReader::MAX_PRODUCTS))
    end

    def initialize(account, creative)
      @account  = account
      @creative = creative
    end

    def call(items)
      Product.transaction { items.map { |item| save(item) } }
    end

    private

    def save(item)
      product = find(item) || @account.products.build(name: item[:name].to_s.squish, enabled: 't')

      # Campo vazio não apaga o que já está no catálogo.
      product.selling_price_cents = item[:selling_price_cents].to_i if item[:selling_price_cents].present?
      if item[:promo_price_cents].present?
        product.promo_price_cents = item[:promo_price_cents].to_i
        product.promo_ends_on = item[:promo_ends_on]
      end
      product.save!
      copy_image(product)
      product
    end

    # Sem id, um produto de mesmo nome é atualizado em vez de duplicado.
    def find(item)
      scope = @account.products.kept.where(enabled: 't')
      return scope.find_by(id: item[:product_id]) if item[:product_id].present?

      name = QuickReply.fold(item[:name])
      scope.to_a.find { |p| QuickReply.fold(p.name) == name }
    end

    # Cópia própria: apagar o criativo não pode tirar a foto do produto.
    def copy_image(product)
      return unless @creative&.image&.attached? && !product.image.attached?

      product.image.attach(io: StringIO.new(@creative.image.download), filename: @creative.image.filename.to_s,
                           content_type: @creative.image.content_type, identify: false)
      product.image.attachment&.update_column(:account_id, @account.id)
    end
  end
end
