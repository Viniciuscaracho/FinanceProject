# frozen_string_literal: true

module WhatsApp
  # Baixa o estoque e lança a receita de uma venda confirmada pela vendedora.
  class SaleConfirmation
    Result = Struct.new(:error, :transaction, :product, keyword_init: true)

    def self.call(account:, message:, product_id:, quantity:, origin:)
      return Result.new(error: 'Essa mensagem já teve uma venda confirmada') if message.sale_confirmed_at?

      product  = account.products.find_by(id: product_id)
      quantity = quantity.to_i
      return Result.new(error: 'Produto inválido') unless product
      return Result.new(error: 'Quantidade inválida') unless quantity.positive?

      entry = nil
      message.with_lock do
        return Result.new(error: 'Essa mensagem já teve uma venda confirmada') if message.sale_confirmed_at?

        unless product.stock_quantity.nil? # nil = estoque não controlado
          product.update!(stock_quantity: [product.stock_quantity - quantity, 0].max)
        end
        entry = account.transactions.create!(
          bank_account:     account.default_bank_account,
          transaction_type: :revenue,
          due_date:         Date.current,
          name:             "Venda WhatsApp — #{product.name}",
          description:      "#{quantity}x #{product.name} — confirmado por comprovante #{origin}",
          amount_cents:     quantity * product.current_price_cents,
          amount_currency:  product.currency,
          contact:          message.try(:contact) || message.try(:whatsapp_conversation)&.contact,
          paid:             true,
          paid_at:          Time.current,
          payment_type:     :on_cash,
          payment_method:   :pix,
          kind:             :simple
        )
        message.update!(sale_confirmed_at: Time.current)
      end

      Result.new(transaction: entry, product: product.reload)
    end
  end
end
