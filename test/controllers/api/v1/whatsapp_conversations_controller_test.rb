# frozen_string_literal: true

require 'test_helper'

class Api::V1::WhatsappConversationsControllerTest < ActionDispatch::IntegrationTest
  setup do
    @user, @account = register_user
    @headers = { 'Authorization' => "Bearer #{generate_auth_token(@user)}" }
    @conversation = WhatsappConversation.create!(account: @account, phone: '5511999990000', push_name: 'Maria Cliente')
  end

  test 'requires authentication' do
    get api_v1_whatsapp_conversations_url(format: :json)
    assert_response :unauthorized
  end

  test 'index lists conversations for the current account only' do
    _, other_account = register_user
    WhatsappConversation.create!(account: other_account, phone: '5511888880000')

    get api_v1_whatsapp_conversations_url(format: :json), headers: @headers
    assert_response :success

    phones = response.parsed_body.map { |c| c['phone'] }
    assert_equal [@conversation.phone], phones
  end

  test 'messages lists messages for the conversation ordered by most recent first' do
    WhatsappConversationMessage.create!(account: @account, whatsapp_conversation: @conversation,
                                          message_type: 'text', body: 'primeira', received_at: 2.hours.ago, created_at: 2.hours.ago)
    WhatsappConversationMessage.create!(account: @account, whatsapp_conversation: @conversation,
                                          message_type: 'text', body: 'segunda', received_at: 1.minute.ago, created_at: 1.minute.ago)

    get messages_api_v1_whatsapp_conversation_url(@conversation, format: :json), headers: @headers

    assert_response :success
    bodies = response.parsed_body.map { |m| m['body'] }
    assert_equal %w[segunda primeira], bodies
  end

  test 'generate_draft generates and returns a draft' do
    WhatsappConversationMessage.create!(account: @account, whatsapp_conversation: @conversation,
                                          message_type: 'text', body: 'oi', received_at: Time.current)
    Coaching::AnthropicClient.any_instance.stubs(:chat).returns({ draft_text: 'Rascunho gerado' }.to_json)

    post generate_draft_api_v1_whatsapp_conversation_url(@conversation, format: :json), headers: @headers

    assert_response :success
    assert_equal 'Rascunho gerado', response.parsed_body['draft_text']
  end

  test 'generate_draft includes the mentioned catalog products with their current image and text' do
    product = create_product(@account, name: 'Colageno', auto_reply_text: 'Temos Colageno disponível!')
    WhatsappConversationMessage.create!(account: @account, whatsapp_conversation: @conversation,
                                          message_type: 'text', body: 'Tem Colageno?', product: product, received_at: Time.current)
    Coaching::AnthropicClient.any_instance.stubs(:chat).returns({ draft_text: 'Temos sim!' }.to_json)

    post generate_draft_api_v1_whatsapp_conversation_url(@conversation, format: :json), headers: @headers

    assert_response :success
    mentioned = response.parsed_body['mentioned_products']
    assert_equal 1, mentioned.size
    assert_equal 'Colageno', mentioned.first['name']
  end

  test 'does not allow generating a draft for a conversation from another account' do
    _, other_account = register_user
    other_conversation = WhatsappConversation.create!(account: other_account, phone: '5511888880000')

    post generate_draft_api_v1_whatsapp_conversation_url(other_conversation, format: :json), headers: @headers
    assert_response :not_found
  end

  test 'send_reply sends to the client and logs the outbound message' do
    WhatsApp::EvolutionApiClient.stubs(:send_message).returns(success: true)

    assert_difference('WhatsappConversationMessage.count', 1) do
      post send_reply_api_v1_whatsapp_conversation_url(@conversation, format: :json),
           params: { body: 'Temos Colageno disponível!' }, headers: @headers
    end

    assert_response :success
    msg = WhatsappConversationMessage.last
    assert msg.from_me
    assert_equal 'Temos Colageno disponível!', msg.body
  end

  test 'send_reply rejects a blank body without calling the Evolution API' do
    WhatsApp::EvolutionApiClient.expects(:send_message).never

    post send_reply_api_v1_whatsapp_conversation_url(@conversation, format: :json), params: { body: '  ' }, headers: @headers

    assert_response :unprocessable_entity
  end

  test 'send_reply returns the Evolution API error and does not log the message when sending fails' do
    WhatsApp::EvolutionApiClient.stubs(:send_message).returns(success: false, error: 'instância desconectada')

    assert_no_difference('WhatsappConversationMessage.count') do
      post send_reply_api_v1_whatsapp_conversation_url(@conversation, format: :json), params: { body: 'oi' }, headers: @headers
    end

    assert_response :unprocessable_entity
    assert_equal 'instância desconectada', response.parsed_body['error']
  end

  test 'send_reply blocks sending outside the account configured allowed hours' do
    @account.create_whatsapp_config!(allowed_hours_start: 8, allowed_hours_end: 9)
    WhatsApp::EvolutionApiClient.expects(:send_message).never

    travel_to Time.zone.local(2026, 1, 1, 23, 0, 0) do
      post send_reply_api_v1_whatsapp_conversation_url(@conversation, format: :json), params: { body: 'oi' }, headers: @headers
    end

    assert_response :unprocessable_entity
  end

  test 'with an official number only its conversations are listed' do
    user, account = register_user
    WhatsappConfig.create!(account: account, sales_assistant_enabled: true)
    number = WhatsappNumber.create!(account: account, purpose: 'private', provider: 'cloud', external_id: '111')
    official = WhatsappConversation.create!(account: account, phone: '5511911110000', whatsapp_number: number)
    other    = WhatsappConversation.create!(account: account, phone: '5511922220000')
    [[official, { 'key' => { 'channel' => 'cloud' } }], [other, { 'key' => {} }]].each do |conversation, raw|
      WhatsappConversationMessage.create!(account: account, whatsapp_conversation: conversation, from_me: false,
                                          message_type: 'text', body: 'oi', received_at: Time.current, raw: raw)
    end
    headers = { 'Authorization' => "Bearer #{generate_auth_token(user)}" }

    get api_v1_whatsapp_conversations_url(format: :json), headers: headers
    assert_equal [official.id], response.parsed_body.map { |c| c['id'] }

    get messages_api_v1_whatsapp_conversation_url(other, format: :json), headers: headers
    assert_response :not_found
  end
end

