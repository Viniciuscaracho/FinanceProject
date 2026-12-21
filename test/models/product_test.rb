# frozen_string_literal: true

require 'test_helper'

class ProductTest < ActiveSupport::TestCase
  setup do
    @user, @account = register_user
    @product = create_product(@account)
  end

  test 'should create product' do
    assert @product.valid?
    assert_difference('Product.count') do
      create_product(@account).save
    end
  end

  test 'should not create product without name' do
    @product.name = nil
    assert_not @product.valid?
    assert @product.errors[:name].any?
  end

  test 'should not create product with negative stock_quantity' do
    @product.stock_quantity = -1
    assert_not @product.valid?
    assert @product.errors[:stock_quantity].any?
  end

  test 'should not create product with selling_price_cents less than 0' do
    @product.selling_price_cents = -1
    assert_not @product.valid?
    assert @product.errors[:selling_price_cents].any?
  end

  test 'should not create product with excessive cost price' do
    @product.cost_price_cents = 1_000_000_000_000
    assert_not @product.valid?
    assert @product.errors[:cost_price_cents].any?
  end

  test 'normalizes keywords to lowercase, trimmed and without duplicates' do
    @product.keywords = [' Retatrutida ', 'RETA', 'reta', '']
    assert_equal %w[retatrutida reta], @product.keywords
  end

  test 'in_stock scope only returns products with stock_quantity greater than zero' do
    create_product(@account, name: 'Com estoque', stock_quantity: 5)
    create_product(@account, name: 'Sem estoque', stock_quantity: 0)

    assert_includes Product.in_stock.pluck(:name), 'Com estoque'
    assert_not_includes Product.in_stock.pluck(:name), 'Sem estoque'
  end

  test 'is scoped to the account like Service, sharing the offers table' do
    _, other_account = register_user
    other_product = create_product(other_account)

    assert_includes @account.products, @product
    assert_not_includes @account.products, other_product
  end

  test 'discarding a product keeps the record but removes it from kept scope' do
    @product.save!
    @product.discard!
    assert_not_includes Product.kept, @product
    assert_includes Product.with_discarded, @product
  end
end
