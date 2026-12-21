# frozen_string_literal: true

# == Schema Information
#
# Table name: whatsapp_group_summaries
#
#  id                :bigint           not null, primary key
#  highlights        :jsonb            not null
#  messages_count    :integer          default(0), not null
#  period_end        :datetime         not null
#  period_start      :datetime
#  summary_text      :text             not null
#  created_at        :datetime         not null
#  updated_at        :datetime         not null
#  account_id        :bigint           not null
#  whatsapp_group_id :bigint           not null
#
# Indexes
#
#  index_whatsapp_group_summaries_on_whatsapp_group_id_and_created_at (whatsapp_group_id,created_at)
#
# Foreign Keys
#
#  fk_rails_...  (account_id => accounts.id)
#  fk_rails_...  (whatsapp_group_id => whatsapp_groups.id)
#
# Histórico de resumos gerados por IA para um grupo (WhatsApp::GroupSummaryService).
# Cada resumo cobre só as mensagens novas desde o resumo anterior (period_start..period_end).
class WhatsappGroupSummary < ApplicationRecord
  acts_as_tenant :account

  belongs_to :account
  belongs_to :whatsapp_group

  validates :summary_text, presence: true
  validates :period_end, presence: true

  scope :recent, -> { order(created_at: :desc) }
end
