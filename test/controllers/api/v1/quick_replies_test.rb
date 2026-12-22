# frozen_string_literal: true

require 'test_helper'

module Api
  module V1
    class QuickRepliesTest < ActionDispatch::IntegrationTest
      PNG = Base64.decode64('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==')

      setup do
        @user, @account = register_user
        @headers = { 'Authorization' => "Bearer #{generate_auth_token(@user)}" }
      end

      test 'saves a text answer and suggests it by the words of the question' do
        post '/api/v1/quick_replies', headers: @headers,
                                      params: { title: 'Entrega', body: 'Entregamos em 2 dias', keywords: ['Entrega', 'Frete'] }
        assert_response :created
        assert_equal %w[entrega frete], response.parsed_body['keywords']
        reply('Preço', keywords: ['preço', 'quanto custa'])
        conversation = conversation_with('qual o preco e quanto custa o frete?')

        get "/api/v1/whatsapp_conversations/#{conversation.id}/quick_replies", headers: @headers

        assert_equal %w[Preço Entrega], response.parsed_body['suggested'].map { |r| r['title'] }
      end

      test 'words only match whole words, and answered questions are not suggested again' do
        reply('Troca', keywords: ['troca'])
        conversation = conversation_with('vou ali no trocadero')
        get "/api/v1/whatsapp_conversations/#{conversation.id}/quick_replies", headers: @headers
        assert_equal [], response.parsed_body['suggested']

        add_message(conversation, 'e a troca?', created_at: 2.minutes.ago)
        add_message(conversation, 'Trocamos em 7 dias', from_me: true, created_at: 1.minute.ago)
        get "/api/v1/whatsapp_conversations/#{conversation.id}/quick_replies", headers: @headers
        assert_equal [], response.parsed_body['suggested']
        assert_equal ['Troca'], response.parsed_body['others'].map { |r| r['title'] }
      end

      test 'accepts an image alone and can remove it only when a text remains' do
        post '/api/v1/quick_replies', headers: @headers, params: { title: 'Medidas', image: upload(PNG) }
        assert_response :created
        id = response.parsed_body['id']
        assert response.parsed_body['image_url']

        patch "/api/v1/quick_replies/#{id}", headers: @headers, params: { title: 'Medidas', remove_image: 'true' }
        assert_response :unprocessable_entity
        assert QuickReply.unscoped.find(id).image.attached?

        patch "/api/v1/quick_replies/#{id}", headers: @headers, params: { body: 'Veste do 36 ao 44', remove_image: 'true' }
        assert_response :success
        assert_nil response.parsed_body['image_url']
      end

      test 'refuses empty answers, fake images and restricted medicines' do
        [{ title: 'Vazia' },
         { title: 'Falsa', image: upload('<html></html>') },
         { title: 'Preço', body: 'Tirzepatida por R$ 500' }].each do |params|
          assert_no_difference 'QuickReply.unscoped.count' do
            post '/api/v1/quick_replies', headers: @headers, params: params
          end
          assert_response :unprocessable_entity, params[:title]
        end
      end

      test 'another account cannot see, change or send the answer' do
        mine = reply('Entrega')
        other, other_account = register_user
        headers = { 'Authorization' => "Bearer #{generate_auth_token(other)}" }
        conversation = WhatsappConversation.create!(account: other_account, phone: '5511900000001')

        get '/api/v1/quick_replies', headers: headers
        assert_equal [], response.parsed_body
        patch "/api/v1/quick_replies/#{mine.id}", headers: headers, params: { body: 'x' }
        assert_response :not_found
        post "/api/v1/whatsapp_conversations/#{conversation.id}/send_quick_reply", headers: headers,
                                                                                    params: { quick_reply_id: mine.id }
        assert_response :not_found
      end

      test 'sends the image with the text as caption and records it' do
        WhatsApp::EvolutionApiClient.expects(:send_message).never
        WhatsApp::EvolutionApiClient.expects(:send_image)
                                    .with { |args| args[:caption] == 'Nossa tabela' && args[:mime_type] == 'image/png' }
                                    .returns({ success: true })
        post '/api/v1/quick_replies', headers: @headers, params: { title: 'Medidas', body: 'Nossa tabela', image: upload(PNG) }
        id = response.parsed_body['id']
        conversation = conversation_with('qual a medida?')

        post "/api/v1/whatsapp_conversations/#{conversation.id}/send_quick_reply", headers: @headers,
                                                                                    params: { quick_reply_id: id }

        assert_response :success
        assert_equal '[imagem: Medidas] Nossa tabela',
                     WhatsappConversationMessage.unscoped.where(from_me: true).last.body
      end

      test 'the store shows only the answers marked for it' do
        reply('Entrega')
        reply('Interna', show_in_store: false)
        Storefront.create!(account: @account, slug: 'loja-faq', title: 'Loja', pix_key: 'x',
                           whatsapp_phone: '11999999999', active: true)

        get '/api/v1/public/stores/loja-faq'

        assert_equal ['Entrega'], response.parsed_body['faqs'].map { |f| f['title'] }
      end

      private

      def reply(title, **attrs)
        QuickReply.create!({ account: @account, title: title, body: "Resposta #{title}" }.merge(attrs))
      end

      def conversation_with(text)
        WhatsappConversation.create!(account: @account, phone: "55119#{rand(10_000_000..99_999_999)}").tap do |c|
          add_message(c, text)
        end
      end

      def add_message(conversation, text, **attrs)
        WhatsappConversationMessage.create!({ account: @account, whatsapp_conversation: conversation,
                                              message_type: 'text', body: text, received_at: Time.current }.merge(attrs))
      end

      def upload(bytes)
        file = Tempfile.new(['img', '.png'])
        file.binmode
        file.write(bytes)
        file.rewind
        Rack::Test::UploadedFile.new(file.path, 'image/png', true, original_filename: 'img.png')
      end
    end
  end
end
