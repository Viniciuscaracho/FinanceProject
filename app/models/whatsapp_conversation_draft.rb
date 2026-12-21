# frozen_string_literal: true

# == Schema Information
#
# Table name: whatsapp_conversation_drafts
#
#  id                       :bigint           not null, primary key
#  draft_text               :text             not null
#  mentioned_product_ids    :bigint           default([]), not null, is an Array
#  messages_count           :integer          default(0), not null
#  period_end               :datetime         not null
#  period_start             :datetime
#  created_at               :datetime         not null
#  updated_at               :datetime         not null
#  account_id               :bigint           not null
#  whatsapp_conversation_id :bigint           not null
#
# Indexes
#
#  idx_wa_conv_drafts_on_conversation_and_created_at               (whatsapp_conversation_id,created_at)
#  index_whatsapp_conversation_drafts_on_account_id                (account_id)
#  index_whatsapp_conversation_drafts_on_whatsapp_conversation_id  (whatsapp_conversation_id)
#
# Foreign Keys
#
#  fk_rails_...  (account_id => accounts.id)
#  fk_rails_...  (whatsapp_conversation_id => whatsapp_conversations.id)
#
class WhatsappConversationDraft < ApplicationRecord
  acts_as_tenant :account

  belongs_to :account
  belongs_to :whatsapp_conversation

  validates :draft_text, presence: true
  validates :period_end, presence: true

  scope :recent, -> { order(created_at: :desc) }
end
