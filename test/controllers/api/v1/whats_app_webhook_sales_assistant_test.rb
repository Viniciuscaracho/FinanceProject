# frozen_string_literal: true

require 'test_helper'

module Api
  module V1
    # Cobre o roteamento de mensagens privadas pro atendente de IA quando
    # WhatsappConfig#sales_assistant_enabled está ligado — e, principalmente,
    # que nada muda pras contas que não ligaram (sem regressão no fluxo
    # antigo de agendamento/coaching).
    class WhatsAppWebhookSalesAssistantTest < ActionDispatch::IntegrationTest
      include ActiveJob::TestHelper

      WEBHOOK_URL  = '/api/v1/whatsapp/webhook'
      SENDER_PHONE = '5511977776666@s.whatsapp.net'

      setup do
        @previous_key = ENV['PLATFORM_WA_API_KEY']
        ENV['PLATFORM_WA_API_KEY'] = 'test-evolution-key'
        _, @account = register_user
      end

      test 'private text message is routed to ProcessPrivateMessageJob when the sales assistant is enabled' do
        @account.create_whatsapp_config!(sales_assistant_enabled: true)

        assert_enqueued_jobs 1, only: WhatsApp::ProcessPrivateMessageJob do
          post_evolution_message(key: { remoteJid: SENDER_PHONE, fromMe: false, id: 'MSG1' },
                                  message: { conversation: 'Tem Colageno?' })
        end

        assert_response :success
      end

      test 'private text message keeps going to WhatsApp::ProcessMessageJob when the sales assistant is disabled (no regression)' do
        @account.create_whatsapp_config!(sales_assistant_enabled: false)

        assert_enqueued_jobs 1, only: WhatsApp::ProcessMessageJob do
          post_evolution_message(key: { remoteJid: SENDER_PHONE, fromMe: false, id: 'MSG2' },
                                  message: { conversation: 'Quero agendar um horário' })
        end

        assert_no_enqueued_jobs only: WhatsApp::ProcessPrivateMessageJob
        assert_response :success
      end

      test 'private text message keeps going to WhatsApp::ProcessMessageJob when there is no whatsapp_config at all' do
        assert_enqueued_jobs 1, only: WhatsApp::ProcessMessageJob do
          post_evolution_message(key: { remoteJid: SENDER_PHONE, fromMe: false, id: 'MSG3' },
                                  message: { conversation: 'Quero agendar um horário' })
        end

        assert_response :success
      end

      test 'own-number text (from_me) is also routed to the sales assistant instead of the coaching note job' do
        @account.create_whatsapp_config!(sales_assistant_enabled: true)

        assert_enqueued_jobs 1, only: WhatsApp::ProcessPrivateMessageJob do
          post_evolution_message(key: { remoteJid: SENDER_PHONE, fromMe: true, id: 'MSG4' },
                                  message: { conversation: 'Chegou vestido novo!' })
        end

        assert_no_enqueued_jobs only: ::Coaching::ProcessWhatsappMessageJob
        assert_response :success
      end

      test 'private message on Evolution is ignored when the account has an official number' do
        @account.create_whatsapp_config!(sales_assistant_enabled: true, evolution_instance_name: "orbi_#{@account.id}")
        WhatsappNumber.create!(account: @account, purpose: 'private', provider: 'cloud', external_id: '111')

        assert_no_enqueued_jobs do
          post_evolution_message(key: { remoteJid: SENDER_PHONE, fromMe: false, id: 'MSG9' },
                                  message: { conversation: 'oi' })
        end
        assert_response :success
      end

      test 'audio message is routed to the sales assistant instead of the coaching audio job when enabled' do
        @account.create_whatsapp_config!(sales_assistant_enabled: true)

        assert_enqueued_jobs 1, only: WhatsApp::ProcessPrivateMessageJob do
          post_evolution_message(key: { remoteJid: SENDER_PHONE, fromMe: false, id: 'MSG5' },
                                  message: { audioMessage: { url: 'fake' } })
        end

        assert_no_enqueued_jobs only: ::Coaching::ProcessWhatsappAudioJob
        assert_response :success
      end

      teardown { ENV['PLATFORM_WA_API_KEY'] = @previous_key }

      private

      def post_evolution_message(key:, message:, pushName: nil)
        post WEBHOOK_URL, params: {
          event:    'MESSAGES_UPSERT',
          instance: "orbi_#{@account.id}",
          data:     { key: key, message: message, pushName: pushName }.compact
        }.to_json, headers: { 'CONTENT_TYPE' => 'application/json', 'apikey' => 'test-evolution-key' }
      end
    end
  end
end
