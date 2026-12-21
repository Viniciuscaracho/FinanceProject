# frozen_string_literal: true

# == Schema Information
#
# Table name: offers
#
#  id                  :bigint           not null, primary key
#  auto_reply_text     :text
#  cost_price_cents    :bigint           default(0), not null
#  currency            :string           default("BRL"), not null
#  data                :jsonb            not null
#  description         :text
#  discarded_at        :datetime
#  enabled             :string           default("t"), not null
#  internal_code       :string
#  keywords            :string           default([]), not null, is an Array
#  meeting_url         :string
#  metadata            :jsonb            not null
#  modality            :integer          default(0), not null
#  name                :string           not null
#  offer_type_cd       :integer
#  selling_price_cents :bigint           default(0), not null
#  stock_quantity      :integer
#  type                :string           not null
#  unit                :string
#  created_at          :datetime         not null
#  updated_at          :datetime         not null
#  account_id          :bigint           not null
#
# Indexes
#
#  index_offers_on_account_id                            (account_id)
#  index_offers_on_account_id_and_discarded_at           (account_id,discarded_at)
#  index_offers_on_account_id_and_enabled                (account_id,enabled)
#  index_offers_on_account_id_and_internal_code          (account_id,internal_code)
#  index_offers_on_account_id_and_type                   (account_id,type)
#  index_offers_on_discarded_at_and_type_and_account_id  (discarded_at,type,account_id)
#  index_offers_on_keywords                              (keywords) USING gin
#
# Foreign Keys
#
#  fk_rails_...  (account_id => accounts.id)
#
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
