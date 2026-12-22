# frozen_string_literal: true

require 'test_helper'

module WhatsApp
  class ReplyToneTest < ActiveSupport::TestCase
    setup { _, @account = register_user }

    test 'clothing described as reta is not treated as a medicine' do
      ['Tem saia reta?', 'Quero a calça reta no 38', 'corte reto ou linha reta?'].each do |text|
        assert_not RestrictedProducts.match?(text), text
      end
      ['reta', 'Tem reta?', 'quero reta 10mg', 'Retatrutida tem?', 'valor da reta?'].each do |text|
        assert RestrictedProducts.match?(text), text
      end
    end

    test 'the fixed reply does not lecture and still cares when someone is unwell' do
      reply = RestrictedProducts.reply_for(['Tem tirzepatida?'])
      assert_no_match(/médic|farmácia|prescri/i, reply)
      assert_match(/atendimento médico/, RestrictedProducts.reply_for(['usei ozempic e estou passando mal']))
    end

    test 'the AI receives price and description, without restricted products' do
      @account.products.create!(name: 'Saia midi', description: 'Do P ao G.', selling_price_cents: 8990, enabled: 't')
      @account.products.create!(name: 'Caneta', description: 'semaglutida', selling_price_cents: 100, enabled: 't')

      lines = ReplyTone.catalog_lines(@account).join("\n")

      assert_match(/Saia midi \(preço: R\$ ?89,90; estoque: não controlado\): Do P ao G\./, lines)
      assert_no_match(/Caneta/, lines)
    end
  end
end
