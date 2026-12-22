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
class WhatsappGroup < ApplicationRecord
  acts_as_tenant :account

  belongs_to :account
  # Preenchido só em grupo liberado pelo admin: conta dona do número que está no grupo.
  belongs_to :shared_by_account, class_name: 'Account', optional: true
  has_many :whatsapp_group_messages, dependent: :destroy
  has_many :whatsapp_group_summaries, dependent: :destroy

  validates :group_jid, presence: true, uniqueness: { scope: :account_id }

  scope :monitored, -> { where(monitored: true) }
  scope :visible, -> { where(revoked_at: nil) }

  def shared?
    shared_by_account_id.present?
  end

  # Conta cuja instância da Evolution enxerga o grupo.
  def source_account
    shared_by_account || account
  end

  def display_name
    name.presence || group_jid.split('@').first
  end

  def unread_messages_count
    scope = whatsapp_group_messages
    scope = scope.where('whatsapp_group_messages.created_at > ?', last_summarized_at) if last_summarized_at
    scope.count
  end
end
