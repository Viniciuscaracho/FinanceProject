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
class WhatsappConversationMessage < ApplicationRecord
  acts_as_tenant :account

  MESSAGE_TYPES = %w[text audio image video document other].freeze

  belongs_to :account
  belongs_to :whatsapp_conversation
  belongs_to :product, optional: true
  has_one_attached :media

  validates :message_type, inclusion: { in: MESSAGE_TYPES }
  validates :received_at, presence: true

  scope :chronological, -> { order(created_at: :asc) }

  def self.since(time)
    return all unless time

    where('whatsapp_conversation_messages.created_at > ?', time)
  end

  def sender_label
    from_me? ? 'Você' : whatsapp_conversation.display_name
  end
end
