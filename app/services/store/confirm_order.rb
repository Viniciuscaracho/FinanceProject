# frozen_string_literal: true

module Store
  # A vendedora conferiu o pagamento: baixa o estoque e lança a receita.
  class ConfirmOrder
    # @return [String, nil] mensagem de erro
    def self.call(order:, card: false)
      account = order.account

      order.with_lock do
        return 'Este pedido já foi encerrado' unless order.open?

        order.items.each do |item|
          product = account.products.find_by(id: item['product_id'])
          next unless product
          next if product.stock_quantity.nil? # nil = estoque não controlado

          product.update!(stock_quantity: [product.stock_quantity - item['quantity'], 0].max)
        end

        contact = order.contact || find_or_create_contact(order)
        entry = account.transactions.create!(
          bank_account:     account.default_bank_account,
          transaction_type: :revenue,
          due_date:         Date.current,
          name:             "Venda loja — pedido #{order.code}",
          description:      order.items.map { |i| "#{i['quantity']}x #{i['name']}" }.join(', '),
          amount_cents:     order.total_cents,
          amount_currency:  account.default_currency || 'BRL',
          contact:          contact,
          paid:             true,
          paid_at:          Time.current,
          payment_type:     :on_cash,
          payment_method:   card ? :credit_card : :pix,
          kind:             :simple
        )
        order.update!(status: 'confirmed', confirmed_at: Time.current, contact: contact, financial_transaction: entry)
      end
      nil
    end

    def self.find_or_create_contact(order)
      suffix = order.customer_phone.last(8)
      order.account.contacts.find_by("REGEXP_REPLACE(cell_phone_number, '[^0-9]', '', 'g') LIKE ?", "%#{suffix}") ||
        order.account.contacts.create!(contact_type: :customer, person_type: :natural,
                                       first_name: order.customer_name, cell_phone_number: order.customer_phone)
    end
    private_class_method :find_or_create_contact
  end
end
