# frozen_string_literal: true

# == Schema Information
#
# Table name: whatsapp_groups
#
#  id                   :bigint           not null, primary key
#  group_jid            :string           not null
#  last_message_at      :datetime
#  last_summarized_at   :datetime
#  monitored            :boolean          default(FALSE), not null
#  name                 :string
#  revoked_at           :datetime
#  created_at           :datetime         not null
#  updated_at           :datetime         not null
#  account_id           :bigint           not null
#  shared_by_account_id :bigint
#
# Indexes
#
#  index_whatsapp_groups_on_account_id                (account_id)
#  index_whatsapp_groups_on_account_id_and_group_jid  (account_id,group_jid) UNIQUE
#  index_whatsapp_groups_one_active_share             (shared_by_account_id,group_jid) UNIQUE WHERE ((shared_by_account_id IS NOT NULL) AND (revoked_at IS NULL))
#
# Foreign Keys
#
#  fk_rails_...  (account_id => accounts.id)
#
require 'test_helper'

class WhatsappGroupTest < ActiveSupport::TestCase
  setup do
    _, @account = register_user
  end

  def build_group(overrides = {})
    WhatsappGroup.new({ account: @account, group_jid: '1203630@g.us' }.merge(overrides))
  end

  test 'valid with required fields' do
    assert build_group.valid?
  end

  test 'invalid without group_jid' do
    assert_not build_group(group_jid: nil).valid?
  end

  test 'invalid with duplicate group_jid in the same account' do
    build_group.save!
    assert_not build_group.valid?
  end

  test 'allows the same group_jid across different accounts' do
    build_group.save!
    _, other_account = register_user

    assert build_group(account: other_account).valid?
  end

  test 'defaults to not monitored' do
    assert_equal false, build_group.tap(&:save!).monitored
  end

  test 'display_name falls back to the jid prefix when name is blank' do
    group = build_group(group_jid: '1203630@g.us', name: nil)
    assert_equal '1203630', group.display_name
  end

  test 'display_name prefers the stored name' do
    assert_equal 'Promoção Verão', build_group(name: 'Promoção Verão').display_name
  end

  test 'unread_messages_count counts only messages after last_summarized_at' do
    group = build_group(last_summarized_at: 1.hour.ago).tap(&:save!)
    create_group_message(group, created_at: 2.hours.ago)
    create_group_message(group, created_at: 10.minutes.ago)

    assert_equal 1, group.unread_messages_count
  end

  test 'unread_messages_count counts everything when never summarized' do
    group = build_group.tap(&:save!)
    create_group_message(group)
    create_group_message(group)

    assert_equal 2, group.unread_messages_count
  end

  private

  def create_group_message(group, overrides = {})
    WhatsappGroupMessage.create!({
      account: @account, whatsapp_group: group, sender_jid: '5511999990000@s.whatsapp.net',
      message_type: 'text', body: 'oi', received_at: Time.current
    }.merge(overrides))
  end
end
