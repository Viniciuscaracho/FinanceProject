# frozen_string_literal: true

require 'test_helper'

class WhatsappGroupSummaryTest < ActiveSupport::TestCase
  setup do
    _, @account = register_user
    @group = WhatsappGroup.create!(account: @account, group_jid: '1203630@g.us')
  end

  def build_summary(overrides = {})
    WhatsappGroupSummary.new({
      account: @account, whatsapp_group: @group,
      summary_text: 'Resumo de teste', period_end: Time.current
    }.merge(overrides))
  end

  test 'valid with required fields' do
    assert build_summary.valid?
  end

  test 'invalid without summary_text' do
    assert_not build_summary(summary_text: nil).valid?
  end

  test 'invalid without period_end' do
    assert_not build_summary(period_end: nil).valid?
  end

  test 'recent orders by created_at desc' do
    older = build_summary(created_at: 2.hours.ago).tap(&:save!)
    newer = build_summary(created_at: 1.minute.ago).tap(&:save!)

    assert_equal [newer, older], WhatsappGroupSummary.recent.to_a
  end
end
