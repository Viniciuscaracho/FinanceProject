# frozen_string_literal: true

# == Schema Information
#
# Table name: whatsapp_group_summaries
#
#  id                    :bigint           not null, primary key
#  highlights            :jsonb            not null
#  mentioned_product_ids :bigint           default([]), not null, is an Array
#  messages_count        :integer          default(0), not null
#  period_end            :datetime         not null
#  period_start          :datetime
#  summary_text          :text             not null
#  created_at            :datetime         not null
#  updated_at            :datetime         not null
#  account_id            :bigint           not null
#  whatsapp_group_id     :bigint           not null
#
# Indexes
#
#  idx_wg_summaries_on_group_and_created_at             (whatsapp_group_id,created_at)
#  index_whatsapp_group_summaries_on_account_id         (account_id)
#  index_whatsapp_group_summaries_on_whatsapp_group_id  (whatsapp_group_id)
#
# Foreign Keys
#
#  fk_rails_...  (account_id => accounts.id)
#  fk_rails_...  (whatsapp_group_id => whatsapp_groups.id)
#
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
