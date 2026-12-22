# frozen_string_literal: true

# == Schema Information
#
# Table name: whatsapp_conversations
#
#  id                      :bigint           not null, primary key
#  last_draft_generated_at :datetime
#  last_message_at         :datetime
#  phone                   :string           not null
#  push_name               :string
#  created_at              :datetime         not null
#  updated_at              :datetime         not null
#  account_id              :bigint           not null
#  contact_id              :bigint
#  whatsapp_number_id      :bigint
#
# Indexes
#
#  index_wa_conversations_phone_per_number             (account_id,whatsapp_number_id,phone) UNIQUE WHERE (whatsapp_number_id IS NOT NULL)
#  index_wa_conversations_phone_without_number         (account_id,phone) UNIQUE WHERE (whatsapp_number_id IS NULL)
#  index_whatsapp_conversations_on_account_id          (account_id)
#  index_whatsapp_conversations_on_contact_id          (contact_id)
#  index_whatsapp_conversations_on_whatsapp_number_id  (whatsapp_number_id)
#
# Foreign Keys
#
#  fk_rails_...  (account_id => accounts.id)
#  fk_rails_...  (contact_id => people.id)
#  fk_rails_...  (whatsapp_number_id => whatsapp_numbers.id)
#
require 'test_helper'

class WhatsappConversationTest < ActiveSupport::TestCase
  setup do
    _, @account = register_user
  end

  def build_conversation(overrides = {})
    WhatsappConversation.new({ account: @account, phone: '5511999990000' }.merge(overrides))
  end

  test 'valid with required fields' do
    assert build_conversation.valid?
  end

  test 'invalid without phone' do
    assert_not build_conversation(phone: nil).valid?
  end

  test 'invalid with duplicate phone in the same account' do
    build_conversation.save!
    assert_not build_conversation.valid?
  end

  test 'allows the same phone across different accounts' do
    build_conversation.save!
    _, other_account = register_user

    assert build_conversation(account: other_account).valid?
  end

  test 'display_name falls back to the phone when no contact or push_name' do
    assert_equal '5511999990000', build_conversation(push_name: nil).display_name
  end

  test 'display_name prefers push_name over phone' do
    assert_equal 'Maria', build_conversation(push_name: 'Maria').display_name
  end

  test 'display_name prefers the linked contact name over push_name' do
    contact = create_contact(@account, name: 'Maria Cliente')
    conversation = build_conversation(contact: contact, push_name: 'outro nome')
    assert_equal contact.name, conversation.display_name
  end

  test 'unread_messages_count counts only client messages after last_draft_generated_at' do
    conversation = build_conversation(last_draft_generated_at: 1.hour.ago).tap(&:save!)
    create_conversation_message(conversation, created_at: 2.hours.ago)
    create_conversation_message(conversation, created_at: 10.minutes.ago)

    assert_equal 1, conversation.unread_messages_count
  end

  test 'unread_messages_count counts everything when never drafted' do
    conversation = build_conversation.tap(&:save!)
    create_conversation_message(conversation)
    create_conversation_message(conversation)

    assert_equal 2, conversation.unread_messages_count
  end

  test 'unread_messages_count ignores messages sent by the seller (from_me)' do
    conversation = build_conversation.tap(&:save!)
    create_conversation_message(conversation)
    create_conversation_message(conversation, from_me: true)

    assert_equal 1, conversation.unread_messages_count
  end

  private

  def create_conversation_message(conversation, overrides = {})
    WhatsappConversationMessage.create!({
      account: @account, whatsapp_conversation: conversation,
      message_type: 'text', body: 'oi', received_at: Time.current
    }.merge(overrides))
  end
end
