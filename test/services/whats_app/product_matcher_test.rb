# frozen_string_literal: true

require 'test_helper'

module WhatsApp
  class ProductMatcherTest < ActiveSupport::TestCase
    setup do
      _, @account = register_user
      @colageno = create_product(@account, name: 'Colageno', keywords: %w[colageno cola])
      @serum = create_product(@account, name: 'Serum', keywords: %w[serum serumfacial])
    end

    test 'matches by keyword, case-insensitive' do
      assert_equal @colageno, WhatsApp::ProductMatcher.call(@account, 'Tem COLA disponível?')
    end

    test 'matches by keyword ignoring accents' do
      product = create_product(@account, name: 'Caneta', keywords: ['caneta emagrecedora'])
      assert_equal product, WhatsApp::ProductMatcher.call(@account, 'quero a caneta emagrecêdora')
    end

    test 'matches by product name when no keyword matches' do
      product = create_product(@account, name: 'Shampoo', keywords: [])
      assert_equal product, WhatsApp::ProductMatcher.call(@account, 'vocês têm shampoo?')
    end

    test 'returns nil when nothing matches' do
      assert_nil WhatsApp::ProductMatcher.call(@account, 'oi, tudo bem?')
    end

    test 'returns nil for blank text' do
      assert_nil WhatsApp::ProductMatcher.call(@account, nil)
      assert_nil WhatsApp::ProductMatcher.call(@account, '')
    end

    test 'does not match a product from another account' do
      _, other_account = register_user
      create_product(other_account, name: 'Protetor', keywords: ['protetor'])

      assert_nil WhatsApp::ProductMatcher.call(@account, 'quero Protetor')
    end

    test 'picks a distinct product correctly even with multiple candidates' do
      assert_equal @serum, WhatsApp::ProductMatcher.call(@account, 'Oi, quanto custa o serumfacial?')
    end
  end
end
