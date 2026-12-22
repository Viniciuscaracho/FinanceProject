# frozen_string_literal: true

require 'test_helper'

class Api::V1::WhatsappGroupsControllerTest < ActionDispatch::IntegrationTest
  setup do
    @user, @account = register_user
    @headers = { 'Authorization' => "Bearer #{generate_auth_token(@user)}" }
    @group   = WhatsappGroup.create!(account: @account, group_jid: '1203630@g.us', name: 'Promoção Verão')
  end

  test 'requires authentication' do
    get api_v1_whatsapp_groups_url(format: :json)
    assert_response :unauthorized
  end

  test 'index lists groups for the current account only' do
    _, other_account = register_user
    WhatsappGroup.create!(account: other_account, group_jid: 'outro@g.us')

    get api_v1_whatsapp_groups_url(format: :json), headers: @headers
    assert_response :success

    jids = response.parsed_body.map { |g| g['group_jid'] }
    assert_equal [@group.group_jid], jids
  end

  test 'update toggles monitored' do
    patch api_v1_whatsapp_group_url(@group, format: :json),
          params: { whatsapp_group: { monitored: true } }, headers: @headers

    assert_response :success
    assert_equal true, @group.reload.monitored
  end

  test 'messages lists messages for the group ordered by most recent first' do
    WhatsappGroupMessage.create!(account: @account, whatsapp_group: @group, sender_jid: 'a@s.whatsapp.net',
                                  message_type: 'text', body: 'primeira', received_at: 2.hours.ago, created_at: 2.hours.ago)
    WhatsappGroupMessage.create!(account: @account, whatsapp_group: @group, sender_jid: 'a@s.whatsapp.net',
                                  message_type: 'text', body: 'segunda', received_at: 1.minute.ago, created_at: 1.minute.ago)

    get messages_api_v1_whatsapp_group_url(@group, format: :json), headers: @headers

    assert_response :success
    bodies = response.parsed_body.map { |m| m['body'] }
    assert_equal %w[segunda primeira], bodies
  end

  test 'summarize generates and returns a summary' do
    WhatsappGroupMessage.create!(account: @account, whatsapp_group: @group, sender_jid: 'a@s.whatsapp.net',
                                  message_type: 'text', body: 'oi', received_at: Time.current)
    Coaching::AnthropicClient.any_instance.stubs(:chat).returns({ summary_text: 'Resumo gerado', highlights: [] }.to_json)

    post summarize_api_v1_whatsapp_group_url(@group, format: :json), headers: @headers

    assert_response :success
    assert_equal 'Resumo gerado', response.parsed_body['summary_text']
  end

  test 'summarize includes the mentioned catalog products with their current image and text' do
    product = create_product(@account, name: 'Colageno', auto_reply_text: 'Temos Colageno disponível!')
    WhatsappGroupMessage.create!(account: @account, whatsapp_group: @group, sender_jid: 'a@s.whatsapp.net',
                                  message_type: 'text', body: 'Tem Colageno?', product: product, received_at: Time.current)
    Coaching::AnthropicClient.any_instance.stubs(:chat).returns({ summary_text: 'Perguntaram sobre Colageno', highlights: [] }.to_json)

    post summarize_api_v1_whatsapp_group_url(@group, format: :json), headers: @headers

    assert_response :success
    mentioned = response.parsed_body['mentioned_products']
    assert_equal 1, mentioned.size
    assert_equal 'Colageno', mentioned.first['name']
    assert_equal 'Temos Colageno disponível!', mentioned.first['auto_reply_text']
  end

  test 'does not allow summarizing or updating a group from another account' do
    _, other_account = register_user
    other_group = WhatsappGroup.create!(account: other_account, group_jid: 'outro2@g.us')

    post summarize_api_v1_whatsapp_group_url(other_group, format: :json), headers: @headers
    assert_response :not_found
  end

  test 'send_reply posts to the group and logs the outbound message' do
    WhatsApp::EvolutionApiClient.stubs(:send_group_message).returns(success: true)

    assert_difference('WhatsappGroupMessage.count', 1) do
      post send_reply_api_v1_whatsapp_group_url(@group, format: :json),
           params: { body: 'Temos Colageno disponível!' }, headers: @headers
    end

    assert_response :success
    msg = WhatsappGroupMessage.last
    assert msg.from_me
    assert_equal 'Temos Colageno disponível!', msg.body
  end

  test 'send_reply rejects a blank body without calling the Evolution API' do
    WhatsApp::EvolutionApiClient.expects(:send_group_message).never

    post send_reply_api_v1_whatsapp_group_url(@group, format: :json), params: { body: '  ' }, headers: @headers

    assert_response :unprocessable_entity
  end

  test 'send_reply returns the Evolution API error and does not log the message when sending fails' do
    WhatsApp::EvolutionApiClient.stubs(:send_group_message).returns(success: false, error: 'instância desconectada')

    assert_no_difference('WhatsappGroupMessage.count') do
      post send_reply_api_v1_whatsapp_group_url(@group, format: :json), params: { body: 'oi' }, headers: @headers
    end

    assert_response :unprocessable_entity
    assert_equal 'instância desconectada', response.parsed_body['error']
  end

  test 'send_reply blocks sending outside the account configured allowed hours' do
    @account.create_whatsapp_config!(allowed_hours_start: 8, allowed_hours_end: 9)
    WhatsApp::EvolutionApiClient.expects(:send_group_message).never

    travel_to Time.zone.local(2026, 1, 1, 23, 0, 0) do
      post send_reply_api_v1_whatsapp_group_url(@group, format: :json), params: { body: 'oi' }, headers: @headers
    end

    assert_response :unprocessable_entity
  end

  test 'sync_names fills only unnamed groups' do
    unnamed = WhatsappGroup.create!(account: @account, group_jid: '999@g.us')
    WhatsApp::EvolutionApiClient.expects(:fetch_group_name)
                                .once.with { |args| args[:group_jid] == '999@g.us' }.returns('Nome Novo')

    post sync_names_api_v1_whatsapp_groups_url(format: :json), headers: @headers

    assert_response :success
    assert_equal 'Nome Novo', unnamed.reload.name
    assert_equal 'Promoção Verão', @group.reload.name
  end

  test 'sync_names reports an error when no name can be fetched' do
    WhatsappGroup.create!(account: @account, group_jid: '999@g.us')

    WhatsApp::EvolutionApiClient.stubs(:fetch_group_name).returns(nil)

    post sync_names_api_v1_whatsapp_groups_url(format: :json), headers: @headers

    assert_response :unprocessable_entity
  end
end
