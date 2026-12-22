# frozen_string_literal: true

module Api
  module V1
    # Confirma uma venda identificada a partir de uma mensagem de grupo (hoje,
    # o fluxo de comprovante de pagamento — WhatsApp::ReceiptDetectorService).
    # A vendedora sempre escolhe produto + quantidade aqui; nada decide isso
    # sozinho. Só depois dessa confirmação é que o estoque é baixado e a
    # entrada é lançada no financeiro da conta.
    class WhatsappGroupMessagesController < ApplicationController
      before_action :set_message, only: %i[confirm_sale]

      # POST /api/v1/whatsapp_group_messages/:id/confirm_sale
      # Body: { product_id:, quantity: }
      def confirm_sale
        if @message.sale_confirmed?
          return render json: { error: 'Essa mensagem já teve uma venda confirmada' }, status: :unprocessable_entity
        end

        product  = Current.account.products.find_by(id: params[:product_id])
        quantity = params[:quantity].to_i
        return render json: { error: 'Produto inválido' }, status: :unprocessable_entity unless product
        return render json: { error: 'Quantidade inválida' }, status: :unprocessable_entity unless quantity.positive?

        entry = nil
        ActiveRecord::Base.transaction do
          decrement_stock!(product, quantity)
          entry = create_financial_entry(product, quantity)
          @message.update!(sale_confirmed_at: Time.current)
        end

        render json: {
          success:         true,
          stock_quantity:  product.reload.stock_quantity,
          transaction_id:  entry&.id
        }
      end

      private

      def set_message
        @message = Current.account.whatsapp_group_messages.find(params[:id])
      end

      def decrement_stock!(product, quantity)
        return if product.stock_quantity.nil? # estoque não controlado pra esse produto

        product.update!(stock_quantity: [product.stock_quantity - quantity, 0].max)
      end

      def create_financial_entry(product, quantity)
        Current.account.transactions.create!(
          bank_account:    Current.account.default_bank_account,
          transaction_type: :revenue,
          due_date:        Date.current,
          name:            "Venda WhatsApp — #{product.name}",
          description:     "#{quantity}x #{product.name} — confirmado por comprovante no grupo \"#{@message.whatsapp_group.display_name}\"",
          amount_cents:    quantity * product.selling_price_cents,
          amount_currency: product.currency,
          contact:         @message.contact,
          paid:            true,
          paid_at:         Time.current,
          payment_type:    :on_cash,
          payment_method:  :pix,
          kind:            :simple
        )
      end
    end
  end
end
