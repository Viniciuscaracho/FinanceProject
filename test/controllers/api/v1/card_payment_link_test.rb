# frozen_string_literal: true

require 'test_helper'

module Api
  module V1
    class CardPaymentLinkTest < ActionDispatch::IntegrationTest
      setup do
        Rails.cache.clear
        user, @account = register_user
        @headers = { 'Authorization' => "Bearer #{generate_auth_token(user)}" }
        @product = @account.products.create!(name: 'Boné', selling_price_cents: 2500, enabled: 't')
        @store = Storefront.create!(account: @account, slug: 'loja-do-link', title: 'Loja', pix_key: 'a@pix.test',
                                    whatsapp_phone: '11988887777', active: true, card_installments: 3)
      end

      test 'saves the link and shows it on the order only while card is accepted' do
        save_link('https://pay.example.test/abc')
        assert_response :success

        post '/api/v1/public/stores/loja-do-link/orders',
             params: { name: 'Maria', phone: '11977776666', items: [{ product_id: @product.id, quantity: 1 }] }, as: :json
        assert_equal 'https://pay.example.test/abc', response.parsed_body['card_payment_link']
        token = response.parsed_body['token']

        @store.update!(card_installments: nil)
        get "/api/v1/public/stores/loja-do-link/orders/#{token}"
        assert_nil response.parsed_body['card_payment_link']
      end

      test 'refuses anything that is not an https address' do
        ['http://pay.example.test', 'javascript:alert(1)', 'pay.example.test', 'https://a b.test'].each do |link|
          save_link(link)
          assert_response :unprocessable_entity, link
        end
        assert_nil @store.reload.card_payment_link
      end

      private

      def save_link(link)
        put '/api/v1/storefront', params: { storefront: { card_payment_link: link } }, headers: @headers, as: :json
      end
    end
  end
end
