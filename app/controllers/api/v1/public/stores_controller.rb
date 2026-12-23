# frozen_string_literal: true

module Api
  module V1
    module Public
      # Loja por link: a cliente vê o catálogo, faz o pedido e envia o
      # comprovante sem criar conta. O pedido só é acessado pelo token dele.
      class StoresController < ActionController::API
        include ActiveStorage::SetCurrent

        # Limite próprio: o Rack::Attack fica desligado fora de produção.
        WRITE_LIMIT = 15
        WRITE_WINDOW = 10.minutes

        before_action :set_storefront
        before_action :throttle_writes, only: %i[create_order receipt]
        before_action :set_order, only: %i[order receipt]

        # GET /api/v1/public/stores/:slug
        def show
          render json: store_json.merge(products: @storefront.products.map { |p| product_json(p) }, faqs: faqs_json)
        end

        # POST /api/v1/public/stores/:slug/orders
        def create_order
          result = ::Store::PlaceOrder.call(
            storefront: @storefront, items: params[:items],
            name: params[:name], phone: params[:phone], note: params[:note]
          )
          return render_error(result.error) if result.error

          render json: order_json(result.order), status: :created
        end

        # GET /api/v1/public/stores/:slug/orders/:token
        def order
          render json: order_json(@order)
        end

        # POST /api/v1/public/stores/:slug/orders/:token/receipt
        def receipt
          error = ::Store::AttachReceipt.call(order: @order, file: params[:receipt])
          return render_error(error) if error

          render json: order_json(@order)
        end

        private

        def set_storefront
          @storefront = Storefront.find_by(slug: params[:slug].to_s.downcase)
          return render json: { error: 'Loja não encontrada' }, status: :not_found unless @storefront&.open?

          ActsAsTenant.current_tenant = @storefront.account
        end

        def set_order
          @order = @storefront.orders.find_by(token: params[:token].to_s)
          render json: { error: 'Pedido não encontrado' }, status: :not_found unless @order
        end

        def throttle_writes
          key = "store:writes:#{request.remote_ip}:#{Time.current.to_i / WRITE_WINDOW.to_i}"
          count = Rails.cache.read(key).to_i + 1
          Rails.cache.write(key, count, expires_in: WRITE_WINDOW)
          render_error('Muitas tentativas. Espere alguns minutos.', :too_many_requests) if count > WRITE_LIMIT
        end

        def render_error(message, status = :unprocessable_entity)
          render json: { error: message }, status: status
        end

        def store_json
          {
            slug:           @storefront.slug,
            title:          @storefront.title,
            description:    @storefront.description,
            whatsapp_phone: @storefront.whatsapp_phone,
            card_installments: @storefront.card_installments
          }
        end

        def faqs_json
          @storefront.account.quick_replies.where(show_in_store: true).with_attached_image.order(:title).map do |reply|
            {
              id:        reply.id,
              title:     reply.title,
              body:      reply.body,
              image_url: (rails_blob_path(reply.image, only_path: true) if reply.image.attached?)
            }
          end
        end

        # Sem custo, estoque exato nem textos internos.
        def product_json(product)
          promo = if product.promo_active?
                    { regular_price_cents: product.selling_price_cents, promo_ends_on: product.promo_ends_on }
                  end

          {
            id:          product.id,
            name:        product.name,
            description: product.description.presence || product.auto_reply_text,
            price_cents: product.current_price_cents,
            sold_out:    !product.stock_quantity.nil? && product.stock_quantity <= 0,
            image_url:   product.image.attached? ? rails_blob_path(product.image, only_path: true) : nil
          }.merge(promo.to_h)
        end

        def order_json(order)
          {
            token:       order.token,
            code:        order.code,
            status:      order.status,
            items:       order.items,
            total_cents: order.total_cents,
            pix_key:     order.open? ? @storefront.pix_key : nil,
            card_payment_link: (@storefront.card_payment_link if order.open? && @storefront.card_installments),
            store:       store_json
          }
        end
      end
    end
  end
end
