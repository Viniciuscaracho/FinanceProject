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
        result = WhatsApp::SaleConfirmation.call(
          account: Current.account, message: @message,
          product_id: params[:product_id], quantity: params[:quantity],
          origin: "no grupo \"#{@message.whatsapp_group.display_name}\""
        )
        return render json: { error: result.error }, status: :unprocessable_entity if result.error

        render json: {
          success:        true,
          stock_quantity: result.product.stock_quantity,
          transaction_id: result.transaction&.id
        }
      end

      private

      def set_message
        @message = Current.account.whatsapp_group_messages.find(params[:id])
      end
    end
  end
end
