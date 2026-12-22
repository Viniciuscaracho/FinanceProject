# frozen_string_literal: true

# == Schema Information
#
# Table name: scheduled_messages
#
#  id                :bigint           not null, primary key
#  active            :boolean          default(TRUE), not null
#  body              :text             not null
#  conversation_ids  :bigint           default([]), not null, is an Array
#  frequency         :string           default("once"), not null
#  last_error        :string
#  last_failed_count :integer          default(0), not null
#  last_run_at       :datetime
#  last_sent_count   :integer          default(0), not null
#  next_run_at       :datetime         not null
#  title             :string           not null
#  created_at        :datetime         not null
#  updated_at        :datetime         not null
#  account_id        :bigint           not null
#
# Indexes
#
#  index_scheduled_messages_on_account_id              (account_id)
#  index_scheduled_messages_on_active_and_next_run_at  (active,next_run_at)
#
# Foreign Keys
#
#  fk_rails_...  (account_id => accounts.id)
#
class ScheduledMessage < ApplicationRecord
  STEPS = { 'once' => nil, 'daily' => 1.day, 'weekly' => 1.week, 'monthly' => 1.month }.freeze
  MAX_RECIPIENTS = 200
  TIME_ZONE = 'America/Sao_Paulo'

  acts_as_tenant :account

  belongs_to :account
  has_one_attached :image

  before_validation :normalize

  validates :title, presence: true, length: { maximum: 60 }
  # 1000 cabe na legenda de imagem do WhatsApp.
  validates :body, length: { maximum: 1000 }
  validate :has_content
  validates :frequency, inclusion: { in: STEPS.keys }
  validates :next_run_at, presence: true
  validate :recipients_belong_to_account
  validate :date_in_the_future, if: -> { active? && (next_run_at_changed? || active_changed?) }

  scope :due, -> { where(active: true).where('next_run_at <= ?', Time.current) }

  # Marca a próxima data antes de enviar, para dois workers não repetirem o envio.
  # Devolve false se outro já pegou esta vez.
  def claim!
    with_lock do
      next false unless active? && next_run_at <= Time.current

      step = STEPS.fetch(frequency)
      upcoming = next_run_at.in_time_zone(TIME_ZONE)
      # Se o servidor ficou parado, envia uma vez só, sem acumular atrasos.
      upcoming += step while step && upcoming <= Time.current
      update_columns(next_run_at: upcoming, active: step.present?, last_run_at: Time.current)
      true
    end
  end

  private

  def normalize
    self.title = title.to_s.strip
    self.body = body.to_s.strip
    self.conversation_ids = Array(conversation_ids).map(&:to_i).uniq
  end

  def has_content
    errors.add(:base, 'Escreva um texto ou envie uma imagem') if body.blank? && !image.attached?
  end

  def recipients_belong_to_account
    return errors.add(:base, 'Escolha pelo menos uma cliente') if conversation_ids.empty?
    return errors.add(:base, "O limite é de #{MAX_RECIPIENTS} clientes") if conversation_ids.size > MAX_RECIPIENTS

    found = WhatsappConversation.where(account_id: account_id, id: conversation_ids).count
    errors.add(:base, 'Cliente não encontrada') if found != conversation_ids.size
  end

  def date_in_the_future
    errors.add(:base, 'Escolha uma data e hora no futuro') if next_run_at && next_run_at <= Time.current
  end
end
