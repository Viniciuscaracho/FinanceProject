# frozen_string_literal: true

require 'test_helper'

class Api::V1::ProductsControllerTest < ActionDispatch::IntegrationTest
  setup do
    @user, @account = register_user
    @headers = { 'Authorization' => "Bearer #{generate_auth_token(@user)}" }
    @product = create_product(@account, name: 'Retatrutida', keywords: %w[retatrutida reta])
  end

  test 'requires authentication' do
    get api_v1_products_url(format: :json)
    assert_response :unauthorized
  end

  test 'index lists products for the current account only' do
    _, other_account = register_user
    create_product(other_account, name: 'Produto de outra conta')

    get api_v1_products_url(format: :json), headers: @headers
    assert_response :success

    names = response.parsed_body.map { |p| p['name'] }
    assert_equal ['Retatrutida'], names
  end

  test 'show returns keywords and auto_reply_text' do
    get api_v1_product_url(@product, format: :json), headers: @headers
    assert_response :success

    body = response.parsed_body
    assert_equal %w[retatrutida reta], body['keywords']
    assert_equal @product.auto_reply_text, body['auto_reply_text']
  end

  test 'create builds a product scoped to the current account' do
    assert_difference('Product.count', 1) do
      post api_v1_products_url(format: :json), params: {
        product: {
          name: 'Tirzepatida', keywords: ['Tirzepatida', ' tirze '],
          auto_reply_text: 'Temos Tirzepatida disponível, fale comigo!',
          selling_price_cents: '150,00'
        }
      }, headers: @headers
    end

    assert_response :created
    body = response.parsed_body
    assert_equal 'Tirzepatida', body['name']
    assert_equal %w[tirzepatida tirze], body['keywords']
    assert_equal 15_000, body['selling_price']['cents']
  end

  test 'create fails without a name' do
    assert_no_difference('Product.count') do
      post api_v1_products_url(format: :json), params: { product: { name: '' } }, headers: @headers
    end
    assert_response :unprocessable_entity
  end

  test 'update changes auto_reply_text and keywords' do
    patch api_v1_product_url(@product, format: :json),
          params: { product: { auto_reply_text: 'Novo texto automático', keywords: ['novo'] } },
          headers: @headers

    assert_response :success
    @product.reload
    assert_equal 'Novo texto automático', @product.auto_reply_text
    assert_equal ['novo'], @product.keywords
  end

  test 'destroy discards instead of hard-deleting' do
    delete api_v1_product_url(@product, format: :json), headers: @headers
    assert_response :no_content
    assert @product.reload.discarded?
  end

  test 'bulk_destroy discards only the selected products of the current account' do
    second = create_product(@account, name: 'Tirzepatida')
    kept = create_product(@account, name: 'Semaglutida')
    _, other_account = register_user
    other_product = create_product(other_account)

    delete bulk_destroy_api_v1_products_url(format: :json),
           params: { ids: [@product.id, second.id, other_product.id] }, headers: @headers, as: :json

    assert_response :no_content
    assert @product.reload.discarded?
    assert second.reload.discarded?
    assert_not kept.reload.discarded?
    assert_not other_product.reload.discarded?
  end

  test 'upload_image attaches the file and returns its url' do
    file = Rack::Test::UploadedFile.new(StringIO.new('fake-image-bytes'), 'image/png', original_filename: 'produto.png')

    patch upload_image_api_v1_product_url(@product, format: :json), params: { image: file }, headers: @headers

    assert_response :success
    assert @product.reload.image.attached?
    assert_not_nil response.parsed_body['image_url']
  end

  test 'upload_image without a file returns an error' do
    patch upload_image_api_v1_product_url(@product, format: :json), headers: @headers
    assert_response :unprocessable_entity
  end

  test 'does not allow updating a product from another account' do
    _, other_account = register_user
    other_product = create_product(other_account)

    patch api_v1_product_url(other_product, format: :json), params: { product: { name: 'hack' } }, headers: @headers
    assert_response :not_found
  end
end
