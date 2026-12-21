# frozen_string_literal: true

require 'test_helper'

class Api::V1::WhatsappGroupMessagesControllerTest < ActionDispatch::IntegrationTest
  setup do
    @user, @account = register_user
    @headers  = { 'Authorization' => "Bearer #{generate_auth_token(@user)}" }
    @group    = WhatsappGroup.create!(account: @account, group_jid: '1203630@g.us', name: 'Promoção Verão')
    @contact  = create_contact(@account, name: 'Maria Cliente', cell_phone: '5511999990000')
    @product  = create_product(@account, name: 'Retatrutida', stock_quantity: 10, selling_price_cents: 89000)
    @message  = WhatsappGroupMessage.create!(
      account: @account, whatsapp_group: @group, contact: @contact, sender_jid: 'a@s.whatsapp.net',
      message_type: 'image', is_potential_receipt: true, detected_amount_cents: 89000, received_at: Time.current
    )
  end

  test 'requires authentication' do
    post confirm_sale_api_v1_whatsapp_group_message_url(@message, format: :json)
    assert_response :unauthorized
  end

  test 'confirms the sale, decrements stock and creates a paid financial transaction' do
    assert_difference('Transaction.count', 1) do
      post confirm_sale_api_v1_whatsapp_group_message_url(@message, format: :json),
           params: { product_id: @product.id, quantity: 1 }, headers: @headers
    end

    assert_response :success
    assert_equal 9, @product.reload.stock_quantity
    assert @message.reload.sale_confirmed?

    transaction = Transaction.last
    assert_equal 89000, transaction.amount_cents
    assert transaction.paid
    assert_equal @contact, transaction.contact
  end

  test 'decrements stock proportionally to the confirmed quantity' do
    post confirm_sale_api_v1_whatsapp_group_message_url(@message, format: :json),
         params: { product_id: @product.id, quantity: 3 }, headers: @headers

    assert_response :success
    assert_equal 7, @product.reload.stock_quantity
  end

  test 'never drops stock below zero' do
    @product.update!(stock_quantity: 1)

    post confirm_sale_api_v1_whatsapp_group_message_url(@message, format: :json),
         params: { product_id: @product.id, quantity: 5 }, headers: @headers

    assert_response :success
    assert_equal 0, @product.reload.stock_quantity
  end

  test 'does not touch stock when the product does not track it' do
    @product.update!(stock_quantity: nil)

    post confirm_sale_api_v1_whatsapp_group_message_url(@message, format: :json),
         params: { product_id: @product.id, quantity: 1 }, headers: @headers

    assert_response :success
    assert_nil @product.reload.stock_quantity
  end

  test 'rejects an invalid product' do
    assert_no_difference('Transaction.count') do
      post confirm_sale_api_v1_whatsapp_group_message_url(@message, format: :json),
           params: { product_id: -1, quantity: 1 }, headers: @headers
    end

    assert_response :unprocessable_entity
  end

  test 'rejects a zero or negative quantity' do
    assert_no_difference('Transaction.count') do
      post confirm_sale_api_v1_whatsapp_group_message_url(@message, format: :json),
           params: { product_id: @product.id, quantity: 0 }, headers: @headers
    end

    assert_response :unprocessable_entity
  end

  test 'does not allow confirming the same message twice' do
    post confirm_sale_api_v1_whatsapp_group_message_url(@message, format: :json),
         params: { product_id: @product.id, quantity: 1 }, headers: @headers
    assert_response :success

    assert_no_difference('Transaction.count') do
      post confirm_sale_api_v1_whatsapp_group_message_url(@message, format: :json),
           params: { product_id: @product.id, quantity: 1 }, headers: @headers
    end

    assert_response :unprocessable_entity
  end

  test 'does not allow confirming a message from another account' do
    _, other_account = register_user
    other_group = WhatsappGroup.create!(account: other_account, group_jid: 'outro@g.us')
    other_message = WhatsappGroupMessage.create!(
      account: other_account, whatsapp_group: other_group, sender_jid: 'x@s.whatsapp.net',
      message_type: 'image', received_at: Time.current
    )

    post confirm_sale_api_v1_whatsapp_group_message_url(other_message, format: :json),
         params: { product_id: @product.id, quantity: 1 }, headers: @headers

    assert_response :not_found
  end
end
