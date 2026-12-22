# frozen_string_literal: true

require 'test_helper'

module Api
  module V1
    # Cobre o roteamento de mensagens de grupo (Evolution API) pro job de
    # ingestão — a mudança central desta fatia foi parar de ignorar `@g.us`.
    # Não testa o conteúdo da ingestão em si (isso é do job); só garante que
    # o webhook identifica grupo vs. 1:1 corretamente e não regride o fluxo
    # existente de coaching.
    class WhatsAppWebhookEvolutionGroupsTest < ActionDispatch::IntegrationTest
      include ActiveJob::TestHelper

      WEBHOOK_URL = '/api/v1/whatsapp/webhook'
      GROUP_JID   = '120363012345678901@g.us'

      setup do
        @previous_key = ENV['PLATFORM_WA_API_KEY']
        ENV['PLATFORM_WA_API_KEY'] = 'test-evolution-key'
        _, @account = register_user
      end

      test 'group message (@g.us) is routed to ProcessGroupMessageJob instead of being ignored' do
        assert_enqueued_jobs 1, only: WhatsApp::ProcessGroupMessageJob do
          post_evolution_message(
            key: { remoteJid: GROUP_JID, fromMe: false, id: 'MSG1', participant: '5511999990000@s.whatsapp.net' },
            message: { conversation: 'Tem o vestido azul no P?' },
            pushName: 'Maria Cliente'
          )
        end

        assert_response :success
      end

      test 'group message is a no-op when the Evolution instance does not resolve an account' do
        assert_no_enqueued_jobs only: WhatsApp::ProcessGroupMessageJob do
          post WEBHOOK_URL, params: {
            event: 'MESSAGES_UPSERT', instance: 'orbi_999999',
            data: { key: { remoteJid: GROUP_JID, fromMe: false, id: 'MSG2' }, message: { conversation: 'oi' } }
          }.to_json, headers: { 'CONTENT_TYPE' => 'application/json', 'apikey' => 'test-evolution-key' }
        end

        assert_response :success
      end

      test '1:1 messages keep being routed to WhatsApp::ProcessMessageJob as before (no regression)' do
        assert_enqueued_jobs 1, only: WhatsApp::ProcessMessageJob do
          post_evolution_message(
            key: { remoteJid: '5511977776666@s.whatsapp.net', fromMe: false, id: 'MSG3' },
            message: { conversation: 'Quero agendar um horário' }
          )
        end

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
