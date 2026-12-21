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
class WhatsappGroupSummary < ApplicationRecord
  acts_as_tenant :account

  belongs_to :account
  belongs_to :whatsapp_group

  validates :summary_text, presence: true
  validates :period_end, presence: true

  scope :recent, -> { order(created_at: :desc) }
end
