# frozen_string_literal: true

module Api
  module V1
    # Configuração da loja por link da conta.
    class StorefrontsController < ApplicationController
      # A chave Pix define quem recebe o dinheiro: só quem administra a conta.
      before_action -> { authorize! :manage, :account_settings }, only: :update

      # GET /api/v1/storefront
      def show
        render json: storefront_json(current_storefront)
      end

      # PUT /api/v1/storefront
      def update
        storefront = current_storefront
        storefront.assign_attributes(params.require(:storefront).permit(
          :slug, :title, :description, :whatsapp_phone, :pix_key, :active, :card_installments, :card_payment_link
        ))

        if storefront.save
          render json: storefront_json(storefront)
        else
          render json: { error: storefront.errors.full_messages.to_sentence }, status: :unprocessable_entity
        end
      end

      private

      def current_storefront
        Storefront.find_by(account_id: Current.account.id) || build_storefront
      end

      def build_storefront
        account = Current.account
        # account.name é um PersonName, cujo #first não aceita tamanho.
        title = (account.name.presence || account.company&.name || 'Minha loja').to_s
        base = title.parameterize.first(30).delete_suffix('-')
        base = 'loja' if base.length < 3
        slug = Storefront.exists?(slug: base) ? "#{base}-#{account.id}" : base

        Storefront.new(account: account, title: title.first(80), slug: slug, pix_key: account.pix_key)
      end

      def storefront_json(storefront)
        listed = storefront.products

        {
          persisted:      storefront.persisted?,
          slug:           storefront.slug,
          title:          storefront.title,
          description:    storefront.description,
          whatsapp_phone: storefront.whatsapp_phone,
          pix_key:        storefront.pix_key,
          active:         storefront.active,
          card_installments: storefront.card_installments,
          card_payment_link: storefront.card_payment_link,
          listed_count:   listed.size
        }
      end
    end
  end
end
