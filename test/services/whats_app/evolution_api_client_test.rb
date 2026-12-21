# frozen_string_literal: true

require 'test_helper'

module WhatsApp
  class EvolutionApiClientTest < ActiveSupport::TestCase
    setup do
      _, @account = register_user
      @account.create_whatsapp_config!(
        enabled: true,
        evolution_api_url: 'http://localhost:8080',
        evolution_api_key: 'key',
        evolution_instance_name: 'test'
      )
    end

    test 'send_group_message posts the raw group jid without normalizing it as a phone number' do
      response = stub_success({ 'key' => { 'id' => 'MSG1' } })
      HTTParty.stubs(:post).returns(response)

      result = WhatsApp::EvolutionApiClient.send_group_message(
        account: @account, group_jid: '1203630@g.us', message: 'Temos Retatrutida disponível!'
      )

      assert result[:success]
    end

    test 'send_group_message sends the exact group jid as the number field' do
      captured_body = nil
      HTTParty.stubs(:post).with do |_url, opts|
        captured_body = JSON.parse(opts[:body])
        true
      end.returns(stub_success({}))

      WhatsApp::EvolutionApiClient.send_group_message(
        account: @account, group_jid: '1203630@g.us', message: 'oi'
      )

      assert_equal '1203630@g.us', captured_body['number']
      assert_equal 'oi', captured_body['text']
    end

    test 'send_group_message requires account, group_jid and message' do
      assert_not WhatsApp::EvolutionApiClient.send_group_message(account: nil, group_jid: 'x@g.us', message: 'oi')[:success]
      assert_not WhatsApp::EvolutionApiClient.send_group_message(account: @account, group_jid: nil, message: 'oi')[:success]
      assert_not WhatsApp::EvolutionApiClient.send_group_message(account: @account, group_jid: 'x@g.us', message: '')[:success]
    end

    test 'send_group_message fails gracefully when Evolution API is not configured' do
      _, other_account = register_user

      result = WhatsApp::EvolutionApiClient.send_group_message(
        account: other_account, group_jid: '1203630@g.us', message: 'oi'
      )

      assert_not result[:success]
    end

    test 'send_message (1:1) still normalizes the phone number, unlike send_group_message' do
      captured_body = nil
      HTTParty.stubs(:post).with do |_url, opts|
        captured_body = JSON.parse(opts[:body])
        true
      end.returns(stub_success({}))

      WhatsApp::EvolutionApiClient.send_message(account: @account, phone: '11999990000', message: 'oi')

      assert_equal '5511999990000', captured_body['number']
    end

    private

    def stub_success(parsed)
      response = mock('response')
      response.stubs(:success?).returns(true)
      response.stubs(:parsed_response).returns(parsed)
      response
    end
  end
end
