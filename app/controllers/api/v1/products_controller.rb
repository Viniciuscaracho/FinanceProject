# frozen_string_literal: true

module Api
  module V1
    # Catálogo de produtos/tópicos de venda: nome, palavras-chave, foto e o
    # texto que acompanha a foto quando enviado. Não envia nada sozinho —
    # é só o cadastro. O envio automático baseado em pergunta do grupo é a
    # próxima fatia (agente de IA).
    class ProductsController < ApplicationController
      before_action :set_product, only: %i[show update destroy upload_image]

      # GET /api/v1/products
      def index
        products = current_account.products.where(enabled: 't').order(:name).limit(500)
        render json: products.map { |p| product_json(p) }
      end

      # GET /api/v1/products/:id
      def show
        render json: product_json(@product)
      end

      # POST /api/v1/products
      def create
        product = current_account.products.build(product_params)
        product.enabled = 't'

        if product.save
          render json: product_json(product), status: :created
        else
          render json: { errors: product.errors.full_messages }, status: :unprocessable_entity
        end
      end

      # PATCH /api/v1/products/:id
      def update
        if @product.update(product_params)
          render json: product_json(@product)
        else
          render json: { errors: @product.errors.full_messages }, status: :unprocessable_entity
        end
      end

      # DELETE /api/v1/products/:id
      def destroy
        @product.discard!
        head :no_content
      end

      # POST /api/v1/products/import
      # Cadastra ou atualiza os produtos revisados pela vendedora na leitura de um criativo.
      def import
        items = params.permit(items: %i[product_id name selling_price_cents promo_price_cents promo_ends_on])[:items]
        creative = current_account.creatives.find_by(id: params[:creative_id])

        saved = ::Store::ImportProducts.call(account: current_account, items: Array(items), creative: creative)
        render json: saved.map { |p| product_json(p) }
      rescue ActiveRecord::RecordInvalid => e
        render json: { error: "#{e.record.try(:name)}: #{e.record.errors.full_messages.to_sentence}" }, status: :unprocessable_entity
      end

      # DELETE /api/v1/products/bulk_destroy
      def bulk_destroy
        products = current_account.products.where(id: Array(params[:ids]))
        Product.transaction { products.each(&:discard!) }
        head :no_content
      end

      # PATCH /api/v1/products/:id/upload_image
      def upload_image
        return render json: { error: 'Nenhuma imagem enviada' }, status: :unprocessable_entity unless params[:image].present?

        @product.image.attach(params[:image])
        # `attachments` tem account_id próprio (conta do consumo de storage) —
        # attach sozinho não preenche, então completamos depois.
        @product.image.attachment&.update_column(:account_id, current_account.id)

        render json: product_json(@product.reload)
      end

      private

      def current_account
        Current.account
      end

      def set_product
        @product = current_account.products.find(params[:id])
      end

      def product_params
        params.require(:product).permit(
          :name, :description, :unit, :internal_code,
          :cost_price_cents, :selling_price_cents, :currency,
          :stock_quantity, :auto_reply_text, :promo_price_cents, :promo_ends_on,
          keywords: []
        )
      end

      def product_json(product)
        {
          id:              product.id,
          name:            product.name,
          description:     product.description,
          auto_reply_text: product.auto_reply_text,
          keywords:        product.keywords || [],
          stock_quantity:  product.stock_quantity,
          unit:            product.unit,
          cost_price: {
            cents:     product.cost_price_cents,
            currency:  product.currency,
            formatted: Money.new(product.cost_price_cents, product.currency).format
          },
          selling_price: {
            cents:     product.selling_price_cents,
            currency:  product.currency,
            formatted: Money.new(product.selling_price_cents, product.currency).format
          },
          promo_price_cents: product.promo_price_cents,
          promo_ends_on:     product.promo_ends_on,
          promo_active:      product.promo_active?,
          image_url:  image_url_for(product),
          enabled:    product.enabled == 't',
          created_at: product.created_at.iso8601,
          updated_at: product.updated_at.iso8601
        }
      end

      def image_url_for(product)
        return nil unless product.image&.attached?

        rails_blob_url(product.image)
      rescue StandardError => e
        Rails.logger.error "[ProductsController] image_url_for falhou para produto #{product&.id}: #{e.message}"
        nil
      end
    end
  end
end
