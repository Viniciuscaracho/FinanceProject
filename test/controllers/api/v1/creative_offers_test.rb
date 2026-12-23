# frozen_string_literal: true

require 'test_helper'

module Api
  module V1
    class CreativeOffersTest < ActionDispatch::IntegrationTest
      PNG = Base64.decode64('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==')

      setup do
        Rails.cache.clear
        user, @account = register_user
        @headers = { 'Authorization' => "Bearer #{generate_auth_token(user)}" }
        @shirt = @account.products.create!(name: 'Camiseta Azul', selling_price_cents: 5000, enabled: 't')
        @tomorrow = Product.today + 1
      end

      test 'reads the image into suggestions, matching the catalog, without saving' do
        ::Coaching::AnthropicClient.any_instance.stubs(:chat).returns(<<~TEXT)
          ```json
          {"titulo": "Queima", "quando_usar": "promoção", "validade": "#{@tomorrow}",
           "produtos": [{"nome": "camiseta azul", "preco": 50, "preco_promocional": 39.9},
                        {"nome": "Boné", "preco": null, "preco_promocional": null}, {"nome": ""}]}
          ```
        TEXT
        file = Tempfile.new(['a', '.png']).tap { |f| f.binmode; f.write(PNG); f.rewind }

        assert_no_difference 'Product.unscoped.count' do
          post '/api/v1/creatives/analyze', params: { image: Rack::Test::UploadedFile.new(file.path, 'image/png') },
                                            headers: @headers
        end

        assert_response :success
        first, second = response.parsed_body['products']
        assert_equal [@shirt.id, 5000, 3990, @tomorrow.iso8601],
                     first.values_at('product_id', 'selling_price_cents', 'promo_price_cents', 'promo_ends_on')
        assert_equal ['Boné', nil, nil], second.values_at('name', 'selling_price_cents', 'product_id')
      end

      test 'a single price is only a promotion when the catalog price is higher' do
        ::Coaching::AnthropicClient.any_instance.stubs(:chat).returns(
          '{"produtos": [{"nome": "Camiseta Azul", "preco_promocional": 39}, {"nome": "Boné", "preco_promocional": 35}]}'
        )

        found = Store::CreativeReader.call(account: @account, bytes: PNG, mime_type: 'image/png')[:products]

        assert_equal [[nil, 3900], [3500, nil]], found.map { |p| p.values_at(:selling_price_cents, :promo_price_cents) }
      end

      test 'uses the catalog product the AI points to, unless dose or quantity differ' do
        ampoules = @account.products.create!(name: 'T.G. 15mg - 4 ampolas', selling_price_cents: 76_999, enabled: 't')
        dose = @account.products.create!(name: 'Synedica 5mg - dose na seringa', selling_price_cents: 8000, enabled: 't')
        ::Coaching::AnthropicClient.any_instance.stubs(:chat).returns({ produtos: [
          { nome: 'TG - 4 Ampolas 15 mg/0,5mL', catalogo: ampoules.name },
          { nome: 'Synedica 2,5 mg', catalogo: dose.name },
          { nome: 'Boné', catalogo: 'não existe' }
        ] }.to_json)

        found = Store::CreativeReader.call(account: @account, bytes: PNG, mime_type: 'image/png')[:products]

        assert_equal [ampoules.id, nil, nil], found.map { |p| p[:product_id] }
      end

      test 'imports confirmed items, updating by name instead of duplicating' do
        assert_difference 'Product.unscoped.count', 1 do
          import([{ name: 'camiseta azul', promo_price_cents: 3990, promo_ends_on: @tomorrow },
                  { name: 'Boné', selling_price_cents: 2500 }])
        end

        assert_response :success
        assert_equal [5000, 3990], [@shirt.reload.selling_price_cents, @shirt.current_price_cents]
      end

      test 'saves nothing when one item is invalid' do
        assert_no_difference 'Product.unscoped.count' do
          import([{ name: 'Boné', selling_price_cents: 2500 },
                  { product_id: @shirt.id, name: 'x', promo_price_cents: 3990 }])
        end

        assert_response :unprocessable_entity
      end

      test 'the store and the order use the promotion only until it expires' do
        Storefront.create!(account: @account, slug: 'loja-da-ana', title: 'Loja', pix_key: 'a@pix.test',
                           whatsapp_phone: '11988887777', active: true)
        @shirt.update!(promo_price_cents: 3990, promo_ends_on: @tomorrow)

        get '/api/v1/public/stores/loja-da-ana'
        assert_equal [3990, 5000], response.parsed_body['products'][0].values_at('price_cents', 'regular_price_cents')
        order
        assert_equal 3990, response.parsed_body['total_cents']

        travel 3.days
        get '/api/v1/public/stores/loja-da-ana'
        assert_equal [5000, nil], response.parsed_body['products'][0].values_at('price_cents', 'regular_price_cents')
        order
        assert_equal 5000, response.parsed_body['total_cents']
      end

      test 'an expired creative is never picked' do
        creative = Creative.new(account: @account, title: 'c', description: 'x', ends_on: Product.today - 1)
        creative.image.attach(io: StringIO.new(PNG), filename: 'a.png', content_type: 'image/png', identify: false)
        creative.save!
        conversation = WhatsappConversation.create!(account: @account, phone: '5511900000011')
        ::Coaching::AnthropicClient.any_instance.expects(:chat).never

        assert_nil WhatsApp::CreativePicker.call(conversation, 'preço?')
      end

      private

      def import(items)
        post '/api/v1/products/import', params: { items: items }, headers: @headers, as: :json
      end

      def order
        post '/api/v1/public/stores/loja-da-ana/orders',
             params: { name: 'Maria', phone: '11977776666', items: [{ product_id: @shirt.id, quantity: 1 }] }, as: :json
      end
    end
  end
end
