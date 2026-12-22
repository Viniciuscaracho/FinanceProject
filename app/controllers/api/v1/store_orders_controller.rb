# frozen_string_literal: true

module Api
  module V1
    # Pedidos que chegaram pela loja, pra vendedora conferir o comprovante.
    class StoreOrdersController < ApplicationController
      before_action :set_order, only: %i[confirm cancel]

      # GET /api/v1/store_orders
      def index
        orders = Current.account.store_orders.with_attached_receipt
                        .order(Arel.sql("CASE status WHEN 'receipt_sent' THEN 0 ELSE 1 END, created_at DESC"))
                        .limit(100)
        render json: orders.map { |o| order_json(o) }
      end

      # POST /api/v1/store_orders/:id/confirm
      def confirm
        error = ::Store::ConfirmOrder.call(order: @order, card: params[:payment_method] == 'credit_card')
        return render json: { error: error }, status: :unprocessable_entity if error

        render json: order_json(@order)
      end

      # POST /api/v1/store_orders/:id/cancel
      def cancel
        @order.with_lock do
          return render json: { error: 'Este pedido já foi encerrado' }, status: :unprocessable_entity unless @order.open?

          @order.update!(status: 'cancelled')
        end
        render json: order_json(@order)
      end

      private

      def set_order
        @order = Current.account.store_orders.find(params[:id])
      end

      def order_json(order)
        {
          id:             order.id,
          code:           order.code,
          status:         order.status,
          customer_name:  order.customer_name,
          customer_phone: order.customer_phone,
          note:           order.note,
          items:          order.items,
          total_cents:    order.total_cents,
          receipt_url:    order.receipt.attached? ? rails_blob_path(order.receipt, only_path: true) : nil,
          receipt_is_pdf: order.receipt.attached? && order.receipt.content_type == 'application/pdf',
          created_at:     order.created_at.iso8601
        }
      end
    end
  end
end
