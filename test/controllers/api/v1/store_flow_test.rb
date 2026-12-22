# frozen_string_literal: true

require 'test_helper'

module Api
  module V1
    class StoreFlowTest < ActionDispatch::IntegrationTest
      PNG = Base64.decode64('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==')

      setup do
        Rails.cache.clear
        @user, @account = register_user
        @headers = { 'Authorization' => "Bearer #{generate_auth_token(@user)}" }
        @shirt = product('Camiseta', price: 5990, stock: 3)
        @store = Storefront.create!(account: @account, slug: 'loja-da-ana', title: 'Loja da Ana',
                                    pix_key: 'ana@pix.test', whatsapp_phone: '(11) 98888-7777', active: true)
      end

      # ── vitrine ───────────────────────────────────────────────────────────

      test 'shows only what can be sold, without cost or stock numbers' do
        product('Tirzepatida 5mg', price: 76_000)
        product('Sem preço', price: 0)
        product('Caneta', price: 1000).update!(description: 'semaglutida')

        get '/api/v1/public/stores/loja-da-ana'

        assert_response :success
        assert_equal ['Camiseta'], response.parsed_body['products'].map { |p| p['name'] }
        assert_equal %w[description id image_url name price_cents sold_out], response.parsed_body['products'][0].keys.sort
        assert_equal '5511988887777', response.parsed_body['whatsapp_phone']
        assert_not response.parsed_body.key?('pix_key')
      end

      test 'an inactive or unknown store is not found' do
        @store.update!(active: false)
        get '/api/v1/public/stores/loja-da-ana'
        assert_response :not_found

        get '/api/v1/public/stores/outra'
        assert_response :not_found
      end

      # ── pedido ────────────────────────────────────────────────────────────

      test 'the price comes from the catalog, not from the browser' do
        place([{ product_id: @shirt.id, quantity: 2, unit_price_cents: 1 }], total_cents: 1)

        assert_response :created
        assert_equal 11_980, response.parsed_body['total_cents']
        assert_equal 'ana@pix.test', response.parsed_body['pix_key']
        assert_equal 3, @shirt.reload.stock_quantity, 'estoque só baixa na confirmação'
      end

      test 'refuses more than the stock, hidden products and another accounts products' do
        _, other = register_user
        foreign = other.products.create!(name: 'Bolsa', selling_price_cents: 100, enabled: 't')
        restricted = product('Ozempic', price: 90_000)

        [[@shirt.id, 4], [@shirt.id, 0], [foreign.id, 1], [restricted.id, 1]].each do |id, quantity|
          assert_no_difference 'StoreOrder.unscoped.count' do
            place([{ product_id: id, quantity: quantity }])
          end
          assert_response :unprocessable_entity
        end
      end

      test 'limits repeated orders from the same address' do
        15.times { place([]) }
        assert_response :unprocessable_entity

        place([{ product_id: @shirt.id, quantity: 1 }])
        assert_response :too_many_requests
      end

      # ── comprovante ───────────────────────────────────────────────────────

      test 'the customer sends the receipt with the order token' do
        order = create_order

        upload(order.token, PNG, 'foto.png', 'image/png')

        assert_response :success
        assert_equal 'receipt_sent', order.reload.status
        assert order.receipt.attached?
        assert_equal @account.id, order.receipt.attachment.account_id
      end

      test 'a file that only claims to be an image is refused' do
        order = create_order

        upload(order.token, '<html><script>alert(1)</script></html>', 'x.png', 'image/png')

        assert_response :unprocessable_entity
        assert_not order.reload.receipt.attached?
      end

      test 'an order is not reachable with a wrong token or through another store' do
        order = create_order
        _, other = register_user
        Storefront.create!(account: other, slug: 'outra-loja', title: 'Outra', pix_key: 'x',
                           whatsapp_phone: '11999999999', active: true)

        get '/api/v1/public/stores/loja-da-ana/orders/errado'
        assert_response :not_found
        get "/api/v1/public/stores/outra-loja/orders/#{order.token}"
        assert_response :not_found
      end

      # ── painel ────────────────────────────────────────────────────────────

      test 'confirming records the revenue once and lowers the stock' do
        order = create_order(quantity: 2)

        assert_difference 'Transaction.unscoped.count', 1 do
          post "/api/v1/store_orders/#{order.id}/confirm", headers: @headers
          assert_response :success
          post "/api/v1/store_orders/#{order.id}/confirm", headers: @headers
          assert_response :unprocessable_entity
        end

        order.reload
        assert_equal ['confirmed', 1], [order.status, @shirt.reload.stock_quantity]
        assert_equal 11_980, order.financial_transaction.amount_cents
        assert_equal 'Maria', order.contact.first_name
      end

      test 'another account cannot see or confirm the order' do
        order = create_order
        other_user, = register_user
        headers = { 'Authorization' => "Bearer #{generate_auth_token(other_user)}" }

        get '/api/v1/store_orders', headers: headers
        assert_equal [], response.parsed_body
        post "/api/v1/store_orders/#{order.id}/confirm", headers: headers
        assert_response :not_found
        assert_equal 'awaiting_receipt', order.reload.status
      end

      test 'the panel requires login' do
        get '/api/v1/store_orders'
        assert_response :unauthorized
      end

      test 'a new store suggests a slug' do
        @store.destroy!

        get '/api/v1/storefront', headers: @headers

        assert_response :success
        assert_not response.parsed_body['persisted']
        assert_match(/\A[a-z0-9-]{3,40}\z/, response.parsed_body['slug'])
      end

      test 'a store cannot open without pix key or advertise restricted medicines' do
        put '/api/v1/storefront', params: { storefront: { pix_key: '' } }, headers: @headers, as: :json
        assert_response :unprocessable_entity

        put '/api/v1/storefront', params: { storefront: { description: 'Tirzepatida pronta entrega' } },
                                  headers: @headers, as: :json
        assert_response :unprocessable_entity
      end

      test 'card by payment link is optional, limited to 12x and recorded as credit card' do
        put '/api/v1/storefront', params: { storefront: { card_installments: 13 } }, headers: @headers, as: :json
        assert_response :unprocessable_entity

        put '/api/v1/storefront', params: { storefront: { card_installments: '12' } }, headers: @headers, as: :json
        assert_response :success

        get '/api/v1/public/stores/loja-da-ana'
        assert_equal 12, response.parsed_body['card_installments']

        order = create_order
        post "/api/v1/store_orders/#{order.id}/confirm", params: { payment_method: 'credit_card' },
                                                         headers: @headers, as: :json
        assert_response :success
        assert_equal :credit_card, order.reload.financial_transaction.payment_method

        put '/api/v1/storefront', params: { storefront: { card_installments: '' } }, headers: @headers, as: :json
        assert_nil @store.reload.card_installments
      end

      private

      def product(name, price:, stock: nil)
        @account.products.create!(name: name, selling_price_cents: price, stock_quantity: stock, enabled: 't')
      end

      def place(items, **extra)
        post '/api/v1/public/stores/loja-da-ana/orders',
             params: { name: 'Maria', phone: '(11) 97777-6666', items: items }.merge(extra), as: :json
      end

      def create_order(quantity: 1)
        place([{ product_id: @shirt.id, quantity: quantity }])
        assert_response :created
        StoreOrder.unscoped.find_by!(token: response.parsed_body['token'])
      end

      def upload(token, bytes, filename, type)
        file = Tempfile.new(['receipt', File.extname(filename)])
        file.binmode
        file.write(bytes)
        file.rewind
        post "/api/v1/public/stores/loja-da-ana/orders/#{token}/receipt",
             params: { receipt: Rack::Test::UploadedFile.new(file.path, type, true, original_filename: filename) }
      end
    end
  end
end
