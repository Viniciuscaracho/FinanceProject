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
#
# Indexes
#
#  index_whatsapp_conversations_on_account_id            (account_id)
#  index_whatsapp_conversations_on_account_id_and_phone   (account_id,phone) UNIQUE
#  index_whatsapp_conversations_on_contact_id             (contact_id)
#
# Foreign Keys
#
#  fk_rails_...  (account_id => accounts.id)
#  fk_rails_...  (contact_id => people.id)
#
# Uma conversa privada (1:1) entre uma cliente e o número de vendas da conta.
# Só é alimentada quando WhatsappConfig#sales_assistant_enabled está ligado —
# ver WhatsApp::ProcessPrivateMessageJob. A IA nunca envia nada sozinha: ela
# só rascunha a próxima resposta (WhatsappConversationDraft) para a vendedora
# revisar e aprovar antes de enviar.
class WhatsappConversation < ApplicationRecord
  acts_as_tenant :account

  belongs_to :account
  belongs_to :contact, class_name: 'Contact', optional: true
  has_many :whatsapp_conversation_messages, dependent: :destroy
  has_many :whatsapp_conversation_drafts, dependent: :destroy

  validates :phone, presence: true, uniqueness: { scope: :account_id }

  def display_name
    contact&.name || push_name.presence || phone
  end

  def unread_messages_count
    scope = whatsapp_conversation_messages.where(from_me: false)
    scope = scope.where('whatsapp_conversation_messages.created_at > ?', last_draft_generated_at) if last_draft_generated_at
    scope.count
  end
end
