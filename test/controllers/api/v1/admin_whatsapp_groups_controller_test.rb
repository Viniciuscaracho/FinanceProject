# frozen_string_literal: true

require 'test_helper'

class Api::V1::AdminWhatsappGroupsControllerTest < ActionDispatch::IntegrationTest
  JID = '1203630@g.us'

  setup do
    @admin, @source = register_user
    @admin.update_column(:admin, true)
    @client_user, @client = register_user
    WhatsApp::EvolutionApiClient.stubs(:fetch_groups)
                                .returns({ success: true, response: [{ jid: JID, name: 'Clientes VIP' }] })
  end

  def headers_for(user)
    { 'Authorization' => "Bearer #{generate_auth_token(user)}" }
  end

  def assign(account_id, user: @admin)
    put '/api/v1/admin/whatsapp_groups/assign',
        params: { group_jid: JID, account_id: account_id, name: 'Clientes VIP' }, headers: headers_for(user)
  end

  def client_groups
    get api_v1_whatsapp_groups_url(format: :json), headers: headers_for(@client_user)
    response.parsed_body
  end

  def deliver(from_me: false)
    WhatsApp::ProcessGroupMessageJob.perform_now(
      account_id: @source.id, group_jid: JID,
      message_key: { 'id' => SecureRandom.hex, 'fromMe' => from_me, 'participant' => '5511988887777@s.whatsapp.net' },
      message_body: { 'conversation' => 'oi' }, push_name: 'Maria'
    )
  end

  def stored_accounts
    ActsAsTenant.without_tenant { WhatsappGroupMessage.order(:id).pluck(:account_id) }
  end

  test 'only the system admin can list or assign' do
    get '/api/v1/admin/whatsapp_groups', headers: headers_for(@client_user)
    assert_response :forbidden

    assign(@client.id, user: @client_user)
    assert_response :forbidden
  end

  test 'lists every group of the number' do
    get '/api/v1/admin/whatsapp_groups', headers: headers_for(@admin)
    assert_response :success
    assert_equal ['Clientes VIP'], response.parsed_body['groups'].map { |g| g['name'] }
  end

  test 'assigned group shows up for the client and receives its messages' do
    assert_empty client_groups

    assign(@client.id)
    assert_response :success

    group = client_groups.sole
    assert_equal true, group['shared']
    assert_equal true, group['monitored']

    deliver
    deliver(from_me: true)
    assert_equal [@client.id, @client.id], stored_accounts
    last = ActsAsTenant.without_tenant { WhatsappGroupMessage.order(:id).last }
    assert_not last.from_me
    assert_equal 'Orbi', last.sender_push_name
  end

  test 'client cannot send replies through the admin number' do
    assign(@client.id)
    id = client_groups.sole['id']
    WhatsApp::EvolutionApiClient.expects(:send_group_message).never

    post send_reply_api_v1_whatsapp_group_url(id, format: :json),
         params: { body: 'oi' }, headers: headers_for(@client_user)
    assert_response :forbidden
  end

  test 'removing access hides the group and stops delivering to the client' do
    assign(@client.id)
    id = client_groups.sole['id']
    assign('')

    assert_empty client_groups
    get messages_api_v1_whatsapp_group_url(id, format: :json), headers: headers_for(@client_user)
    assert_response :not_found
    deliver
    assert_empty stored_accounts
  end

  test 'moving to another account removes it from the previous one' do
    _, other = register_user
    assign(@client.id)
    assign(other.id)

    assert_empty client_groups
    deliver
    assert_equal [other.id], stored_accounts
  end
end
