# frozen_string_literal: true

require 'test_helper'

module WhatsApp
  class ScheduledMessagesTest < ActionDispatch::IntegrationTest
    include ActiveSupport::Testing::TimeHelpers

    setup do
      travel_to Time.find_zone('America/Sao_Paulo').local(2026, 12, 22, 10, 0)
      user, @account = register_user
      @headers = { 'Authorization' => "Bearer #{generate_auth_token(user)}" }
      ActsAsTenant.with_tenant(@account) do
        WhatsappConfig.find_or_create_by!(account: @account)
        @conversation = WhatsappConversation.create!(account: @account, phone: '5511999990000')
      end
    end

    def schedule(**attrs)
      post '/api/v1/scheduled_messages', headers: @headers, as: :json, params: {
        title: 'Aviso', body: 'Chegou novidade', frequency: 'weekly',
        next_run_at: 1.hour.from_now.iso8601, conversation_ids: [@conversation.id]
      }.merge(attrs)
    end

    test 'sends on the date, records it and moves to the next week' do
      schedule
      assert_response :created
      first_run = 1.hour.from_now
      EvolutionApiClient.expects(:send_message).once.returns(success: true)

      ScheduledMessagesJob.perform_now
      travel 2.hours
      2.times { ScheduledMessagesJob.perform_now }

      message = ScheduledMessage.unscoped.last
      assert_equal [1, 0, true], [message.last_sent_count, message.last_failed_count, message.active]
      assert_equal first_run + 1.week, message.next_run_at
      assert_equal 'Chegou novidade', WhatsappConversationMessage.unscoped.where(from_me: true).last.body
    end

    test 'waits for the allowed hours and sends a one-off only once' do
      schedule(frequency: 'once')
      EvolutionApiClient.expects(:send_message).once.returns(success: false, error: 'sem conexão')

      travel 11.hours # 21h em Brasília
      ScheduledMessagesJob.perform_now
      assert ScheduledMessage.unscoped.last.active

      travel 12.hours
      2.times { ScheduledMessagesJob.perform_now }

      message = ScheduledMessage.unscoped.last
      assert_equal [false, 1, 'sem conexão'], [message.active, message.last_failed_count, message.last_error]
    end

    test 'sends the image with the text as caption' do
      png = Base64.decode64('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==')
      file = Tempfile.new(['foto', '.png']).tap { |f| f.binmode; f.write(png); f.rewind }

      post '/api/v1/scheduled_messages', headers: @headers, params: {
        title: 'Foto', body: '', frequency: 'once', next_run_at: 1.hour.from_now.iso8601,
        conversation_ids: [@conversation.id], image: Rack::Test::UploadedFile.new(file.path, 'image/png')
      }
      assert_response :created
      assert response.parsed_body['image_url']

      EvolutionApiClient.expects(:send_image).once.returns(success: true)
      travel 2.hours
      ScheduledMessagesJob.perform_now

      assert_equal 1, ScheduledMessage.unscoped.last.last_sent_count
    end

    test 'refuses a past date, no recipients and another accounts conversation' do
      _, other = register_user
      foreign = ActsAsTenant.with_tenant(other) { WhatsappConversation.create!(account: other, phone: '5511888880000') }

      [{ next_run_at: 1.hour.ago.iso8601 }, { conversation_ids: [] }, { conversation_ids: [foreign.id] }].each do |attrs|
        schedule(**attrs)
        assert_response :unprocessable_entity, attrs.to_s
      end
    end
  end
end
