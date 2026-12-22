# frozen_string_literal: true

# == Schema Information
#
# Table name: whatsapp_configs
#
#  id                      :bigint           not null, primary key
#  allowed_hours_end       :integer          default(20), not null
#  allowed_hours_start     :integer          default(8), not null
#  auto_quick_reply        :boolean          default(FALSE), not null
#  automations             :json
#  connected_phone         :string
#  cooldown_minutes        :integer          default(30), not null
#  enabled                 :boolean          default(FALSE)
#  evolution_api_key       :string
#  evolution_api_url       :string
#  evolution_instance_name :string           default("default")
#  instance_status         :string           default("close")
#  sales_assistant_enabled :boolean          default(FALSE), not null
#  created_at              :datetime         not null
#  updated_at              :datetime         not null
#  account_id              :bigint           not null
#  cloud_phone_number_id   :string
#
# Indexes
#
#  index_whatsapp_configs_on_account_id             (account_id) UNIQUE
#  index_whatsapp_configs_on_cloud_phone_number_id  (cloud_phone_number_id) UNIQUE
#
# Foreign Keys
#
#  fk_rails_...  (account_id => accounts.id)
#
class WhatsappConfig < ApplicationRecord
  acts_as_tenant :account

  belongs_to :account

  validates :account_id, uniqueness: true
  validates :evolution_api_url, presence: true, if: :enabled?
  validates :evolution_api_key, presence: true, if: :enabled?
  validates :evolution_instance_name, presence: true, if: :enabled?
  validates :evolution_api_url, format: { with: URI::DEFAULT_PARSER.make_regexp(%w[http https]) }, allow_blank: true

  scope :enabled, -> { where(enabled: true) }

  # Verifica se a configuração está completa e válida
  def configured?
    enabled? && 
    evolution_api_url.present? && 
    evolution_api_key.present? && 
    evolution_instance_name.present?
  end

  def automation_enabled?(event)
    (automations || {})[event.to_s] != false
  end

  # Retorna a URL base sem barra no final
  def normalized_api_url
    return nil unless evolution_api_url.present?
    evolution_api_url.to_s.chomp('/')
  end
end


