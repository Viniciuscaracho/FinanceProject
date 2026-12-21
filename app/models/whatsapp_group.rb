# frozen_string_literal: true

# == Schema Information
#
# Table name: whatsapp_groups
#
#  id                 :bigint           not null, primary key
#  group_jid          :string           not null
#  last_message_at    :datetime
#  last_summarized_at :datetime
#  monitored          :boolean          default(FALSE), not null
#  name               :string
#  created_at         :datetime         not null
#  updated_at         :datetime         not null
#  account_id         :bigint           not null
#
# Indexes
#
#  index_whatsapp_groups_on_account_id               (account_id)
#  index_whatsapp_groups_on_account_id_and_group_jid (account_id,group_jid) UNIQUE
#
# Foreign Keys
#
#  fk_rails_...  (account_id => accounts.id)
#
# Registro de um grupo do WhatsApp visto pela instância conectada da conta.
# Opt-in por grupo: todo grupo novo entra com monitored: false (só "visto"),
# e só passa a ter mensagens lidas/gravadas depois que a vendedora confirma
# no painel que aquele é um dos grupos de venda dela.
class WhatsappGroup < ApplicationRecord
  acts_as_tenant :account

  belongs_to :account
  has_many :whatsapp_group_messages, dependent: :destroy
  has_many :whatsapp_group_summaries, dependent: :destroy

  validates :group_jid, presence: true, uniqueness: { scope: :account_id }

  scope :monitored, -> { where(monitored: true) }

  def display_name
    name.presence || group_jid.split('@').first
  end

  def unread_messages_count
    scope = whatsapp_group_messages
    scope = scope.where('whatsapp_group_messages.created_at > ?', last_summarized_at) if last_summarized_at
    scope.count
  end
end
