# frozen_string_literal: true

# == Schema Information
#
# Table name: whatsapp_group_messages
#
#  id                    :bigint           not null, primary key
#  body                  :text
#  detected_amount_cents :bigint
#  from_me               :boolean          default(FALSE), not null
#  is_potential_receipt  :boolean          default(FALSE), not null
#  message_type          :string           default("text"), not null
#  raw                   :jsonb            not null
#  received_at           :datetime         not null
#  sale_confirmed_at     :datetime
#  sender_jid            :string           not null
#  sender_phone          :string
#  sender_push_name      :string
#  wamid                 :string
#  created_at            :datetime         not null
#  updated_at            :datetime         not null
#  account_id            :bigint           not null
#  contact_id            :bigint
#  product_id            :bigint
#  whatsapp_group_id     :bigint           not null
#
# Indexes
#
#  idx_wa_group_messages_pending_receipts                 (account_id,is_potential_receipt,sale_confirmed_at)
#  idx_wg_messages_on_group_and_created_at                (whatsapp_group_id,created_at)
#  index_whatsapp_group_messages_on_account_id            (account_id)
#  index_whatsapp_group_messages_on_account_id_and_wamid  (account_id,wamid) UNIQUE
#  index_whatsapp_group_messages_on_contact_id            (contact_id)
#  index_whatsapp_group_messages_on_product_id            (product_id)
#  index_whatsapp_group_messages_on_whatsapp_group_id     (whatsapp_group_id)
#
# Foreign Keys
#
#  fk_rails_...  (account_id => accounts.id)
#  fk_rails_...  (contact_id => people.id)
#  fk_rails_...  (product_id => offers.id)
#  fk_rails_...  (whatsapp_group_id => whatsapp_groups.id)
#
require 'test_helper'

class WhatsappGroupMessageTest < ActiveSupport::TestCase
  setup do
    _, @account = register_user
    @group = WhatsappGroup.create!(account: @account, group_jid: '1203630@g.us', monitored: true)
  end

  def build_message(overrides = {})
    WhatsappGroupMessage.new({
      account: @account, whatsapp_group: @group, sender_jid: '5511999990000@s.whatsapp.net',
      message_type: 'text', body: 'Quero o vestido azul', received_at: Time.current
    }.merge(overrides))
  end

  test 'valid with required fields' do
    assert build_message.valid?
  end

  test 'invalid without sender_jid' do
    assert_not build_message(sender_jid: nil).valid?
  end

  test 'invalid with unknown message_type' do
    assert_not build_message(message_type: 'sticker').valid?
  end

  test 'invalid without received_at' do
    assert_not build_message(received_at: nil).valid?
  end

  test 'sender_label returns Você when from_me' do
    assert_equal 'Você', build_message(from_me: true).sender_label
  end

  test 'sender_label prefers the linked contact name over push name' do
    contact = create_contact(@account, name: 'Maria Cliente')
    msg = build_message(contact: contact, sender_push_name: 'outro nome')
    assert_equal contact.name, msg.sender_label
  end

  test 'sender_label falls back to push name then phone' do
    assert_equal 'Maria', build_message(sender_push_name: 'Maria').sender_label
    assert_equal '5511999990000', build_message(sender_phone: '5511999990000').sender_label
  end

  test '.since returns everything when time is nil' do
    build_message.save!
    assert_equal 1, WhatsappGroupMessage.since(nil).count
  end

  test '.since filters by created_at' do
    old_msg = build_message(created_at: 2.days.ago).tap(&:save!)
    new_msg = build_message(created_at: 1.minute.ago).tap(&:save!)

    result = WhatsappGroupMessage.since(1.hour.ago)
    assert_includes result, new_msg
    assert_not_includes result, old_msg
  end
end
