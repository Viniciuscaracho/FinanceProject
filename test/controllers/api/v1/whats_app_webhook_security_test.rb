# frozen_string_literal: true

require 'test_helper'

module Api
  module V1
    # Autenticação do webhook e roteamento de clientes pelo número oficial.
    class WhatsAppWebhookSecurityTest < ActionDispatch::IntegrationTest
      include ActiveJob::TestHelper

      KEYS = %w[PLATFORM_WA_API_KEY WHATSAPP_APP_SECRET].freeze

      setup do
        _, @account = register_user
        @previous = KEYS.to_h { |k| [k, ENV[k]] }
        ENV['PLATFORM_WA_API_KEY']      = 'platform-key'
        ENV['WHATSAPP_APP_SECRET']      = 'app-secret'
      end

      teardown { @previous.each { |k, v| ENV[k] = v } }

      test 'rejects an Evolution payload without apikey' do
        post_evolution({})
        assert_response :unauthorized
      end

      test 'rejects an Evolution payload with a wrong apikey' do
        post_evolution({ 'apikey' => 'nope' })
        assert_response :unauthorized
      end

      test 'a customer writing to the official number reaches the sales assistant' do
        @account.create_whatsapp_config!(sales_assistant_enabled: true)
        WhatsappNumber.create!(account: @account, purpose: 'private', provider: 'cloud', external_id: '999')

        assert_enqueued_jobs 1, only: ::WhatsApp::ProcessPrivateMessageJob do
          post_cloud
        end
        assert_response :success
      end

      test 'a customer message is not routed when the assistant is off' do
        assert_no_enqueued_jobs only: ::WhatsApp::ProcessPrivateMessageJob do
          post_cloud
        end
      end

      test 'restricted medicines are never offered or matched' do
        assert ::WhatsApp::RestrictedProducts.match?('Tem Retatrutida?')
        assert_not ::WhatsApp::RestrictedProducts.match?('Quero uma camiseta preta')
      end

      private

      def post_evolution(headers)
        post '/api/v1/whatsapp/webhook',
             params: { event: 'MESSAGES_UPSERT', instance: "orbi_#{@account.id}", data: {} }.to_json,
             headers: headers.merge('CONTENT_TYPE' => 'application/json')
      end

      def post_cloud
        payload = {
          object: 'whatsapp_business_account',
          entry: [{ changes: [{ value: {
            metadata: { phone_number_id: '999' },
            contacts: [{ profile: { name: 'Cliente' } }],
            messages: [{ id: "wamid.#{SecureRandom.hex}", from: '5511966665555', type: 'text', text: { body: 'Tem em estoque?' } }]
          } }] }]
        }.to_json
        signature = OpenSSL::HMAC.hexdigest('SHA256', 'app-secret', payload)

        post '/api/v1/whatsapp/webhook', params: payload,
                                         headers: { 'CONTENT_TYPE' => 'application/json', 'X-Hub-Signature-256' => "sha256=#{signature}" }
      end
    end
  end
end
