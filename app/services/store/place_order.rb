# frozen_string_literal: true

module Store
  # Monta o pedido da loja pública. Preço e disponibilidade vêm do catálogo,
  # nunca do que o navegador mandou.
  class PlaceOrder
    MAX_QUANTITY = 20

    Result = Struct.new(:order, :error, keyword_init: true)

    def self.call(storefront:, items:, name:, phone:, note: nil)
      quantities = Hash.new(0)
      Array(items).first(50).each do |item|
        next unless item.respond_to?(:[])

        quantities[item[:product_id].to_i] += item[:quantity].to_i
      end
      return Result.new(error: 'Escolha pelo menos um produto') if quantities.empty?

      products = storefront.products.index_by(&:id)
      lines = quantities.map do |id, quantity|
        product = products[id]
        return Result.new(error: 'Um dos produtos não está mais disponível') unless product
        return Result.new(error: 'Quantidade inválida') unless quantity.between?(1, MAX_QUANTITY)

        if product.stock_quantity && quantity > product.stock_quantity
          return Result.new(error: "#{product.name}: restam #{[product.stock_quantity, 0].max} em estoque")
        end

        { product_id: product.id, name: product.name, quantity: quantity, unit_price_cents: product.selling_price_cents }
      end

      order = StoreOrder.new(
        account: storefront.account, items: lines,
        total_cents: lines.sum { |l| l[:quantity] * l[:unit_price_cents] },
        customer_name: name.to_s.strip, customer_phone: phone.to_s.gsub(/\D/, ''), note: note.to_s.strip.presence
      )
      order.save ? Result.new(order: order) : Result.new(error: order.errors.full_messages.to_sentence)
    end
  end
end
