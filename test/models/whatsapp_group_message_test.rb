# frozen_string_literal: true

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
