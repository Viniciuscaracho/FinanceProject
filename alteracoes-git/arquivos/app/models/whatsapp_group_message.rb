# frozen_string_literal: true

# == Schema Information
#
# Table name: whatsapp_group_messages
#
#  id                :bigint           not null, primary key
#  body              :text
#  from_me           :boolean          default(FALSE), not null
#  message_type      :string           default("text"), not null
#  raw               :jsonb            not null
#  received_at       :datetime         not null
#  sender_jid        :string           not null
#  sender_phone      :string
#  sender_push_name  :string
#  wamid             :string
#  created_at        :datetime         not null
#  updated_at        :datetime         not null
#  account_id        :bigint           not null
#  contact_id        :bigint
#  whatsapp_group_id :bigint           not null
#
# Indexes
#
#  index_whatsapp_group_messages_on_account_id_and_wamid      (account_id,wamid) UNIQUE
#  index_whatsapp_group_messages_on_contact_id                (contact_id)
#  index_whatsapp_group_messages_on_whatsapp_group_id_and_created_at (whatsapp_group_id,created_at)
#
# Foreign Keys
#
#  fk_rails_...  (account_id => accounts.id)
#  fk_rails_...  (contact_id => people.id)
#  fk_rails_...  (whatsapp_group_id => whatsapp_groups.id)
#
# Uma mensagem lida de um grupo monitorado. Camada só de leitura: nada aqui
# dispara envio — isso alimenta o WhatsApp::GroupSummaryService, que gera o
# resumo sob demanda para a vendedora.
class WhatsappGroupMessage < ApplicationRecord
  acts_as_tenant :account

  MESSAGE_TYPES = %w[text audio image video document other].freeze

  belongs_to :account
  belongs_to :whatsapp_group
  belongs_to :contact, class_name: 'Contact', optional: true
  belongs_to :product, optional: true

  # Comprovante de pagamento (print de PIX/transferência) detectado por IA
  # com visão — ver WhatsApp::ReceiptDetectorService. Guardamos a imagem pra
  # vendedora poder olhar antes de confirmar a venda.
  has_one_attached :media

  validates :sender_jid, presence: true
  validates :message_type, inclusion: { in: MESSAGE_TYPES }
  validates :received_at, presence: true

  scope :chronological, -> { order(created_at: :asc) }
  scope :pending_receipts, -> { where(is_potential_receipt: true, sale_confirmed_at: nil) }

  def self.since(time)
    return all unless time

    where('whatsapp_group_messages.created_at > ?', time)
  end

  def sender_label
    return 'Você' if from_me?

    contact&.name || sender_push_name.presence || sender_phone.presence || 'Desconhecido'
  end

  def sale_confirmed?
    sale_confirmed_at.present?
  end
end
