# frozen_string_literal: true

require 'test_helper'

class Api::V1::AdminWhatsappNumbersControllerTest < ActionDispatch::IntegrationTest
  URL = '/api/v1/admin/whatsapp_numbers'

  setup do
    @admin, = register_user
    @admin.update_column(:admin, true)
    @client_user, @client = register_user
    WhatsApp::CloudApiClient.stubs(:display_phone).returns('5511900000000')
  end

  def headers_for(user)
    { 'Authorization' => "Bearer #{generate_auth_token(user)}" }
  end

  def link(account, id: '123', token: nil, user: @admin)
    post URL, params: { account_id: account.id, phone_number_id: id, access_token: token }, headers: headers_for(user)
  end

  test 'only the system admin has access' do
    get URL, headers: headers_for(@client_user)
    assert_response :forbidden
    link(@client, user: @client_user)
    assert_response :forbidden
  end

  test 'linking a number turns the assistant on and never returns the token' do
    link(@client, token: 'segredo-do-cliente')
    assert_response :created
    assert_equal true, response.parsed_body['own_token']
    assert_not_includes response.body, 'segredo-do-cliente'
    assert @client.reload.official_private_number?
    assert @client.whatsapp_config.sales_assistant_enabled?
    assert_equal 'segredo-do-cliente', WhatsappNumber.last.token
    raw = WhatsappNumber.connection.select_value("SELECT access_token FROM whatsapp_numbers WHERE id = #{WhatsappNumber.last.id}")
    assert_not_includes raw, 'segredo-do-cliente'
  end

  test 'the same number cannot be linked twice' do
    link(@client)
    _, other = register_user
    link(other)
    assert_response :unprocessable_entity
    assert_equal 1, WhatsappNumber.count
  end

  test 'refuses an id that Meta does not recognize' do
    WhatsApp::CloudApiClient.stubs(:display_phone).returns(nil)
    link(@client)
    assert_response :unprocessable_entity
    assert_equal 0, WhatsappNumber.count
  end

  test 'a number with conversations is deactivated, not removed' do
    link(@client)
    number = WhatsappNumber.last
    WhatsappConversation.create!(account: @client, phone: '5511911112222', whatsapp_number: number)

    delete "#{URL}/#{number.id}", headers: headers_for(@admin)
    assert_response :unprocessable_entity

    patch "#{URL}/#{number.id}", params: { active: false }, headers: headers_for(@admin)
    assert_response :success
    assert_not number.reload.active
  end
end
