# frozen_string_literal: true

# == Schema Information
#
# Table name: whatsapp_conversation_messages
#
#  id                       :bigint           not null, primary key
#  body                     :text
#  detected_amount_cents    :integer
#  from_me                  :boolean          default(FALSE), not null
#  is_potential_receipt     :boolean          default(FALSE), not null
#  message_type             :string           default("text"), not null
#  raw                      :jsonb            not null
#  received_at              :datetime         not null
#  sale_confirmed_at        :datetime
#  wamid                    :string
#  created_at               :datetime         not null
#  updated_at               :datetime         not null
#  account_id               :bigint           not null
#  product_id               :bigint
#  whatsapp_conversation_id :bigint           not null
#
# Indexes
#
#  idx_wa_conv_messages_on_conversation_and_created_at           (whatsapp_conversation_id,created_at)
#  idx_wa_conv_messages_on_conversation_id                       (whatsapp_conversation_id)
#  index_whatsapp_conversation_messages_on_account_id            (account_id)
#  index_whatsapp_conversation_messages_on_account_id_and_wamid  (account_id,wamid) UNIQUE
#  index_whatsapp_conversation_messages_on_product_id            (product_id)
#
# Foreign Keys
#
#  fk_rails_...  (account_id => accounts.id)
#  fk_rails_...  (product_id => offers.id)
#  fk_rails_...  (whatsapp_conversation_id => whatsapp_conversations.id)
#
require 'test_helper'

class WhatsappConversationMessageTest < ActiveSupport::TestCase
  setup do
    _, @account = register_user
    @conversation = WhatsappConversation.create!(account: @account, phone: '5511999990000')
  end

  def build_message(overrides = {})
    WhatsappConversationMessage.new({
      account: @account, whatsapp_conversation: @conversation,
      message_type: 'text', body: 'Quero o vestido azul', received_at: Time.current
    }.merge(overrides))
  end

  test 'valid with required fields' do
    assert build_message.valid?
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

  test 'sender_label falls back to the conversation display name when not from_me' do
    @conversation.update!(push_name: 'Maria')
    assert_equal 'Maria', build_message(from_me: false).sender_label
  end

  test '.since returns everything when time is nil' do
    build_message.save!
    assert_equal 1, WhatsappConversationMessage.since(nil).count
  end

  test '.since filters by created_at' do
    old_msg = build_message(created_at: 2.days.ago).tap(&:save!)
    new_msg = build_message(created_at: 1.minute.ago).tap(&:save!)

    result = WhatsappConversationMessage.since(1.hour.ago)
    assert_includes result, new_msg
    assert_not_includes result, old_msg
  end
end
