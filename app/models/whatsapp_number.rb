# frozen_string_literal: true

# == Schema Information
#
# Table name: whatsapp_numbers
#
#  id            :bigint           not null, primary key
#  access_token  :text
#  active        :boolean          default(TRUE), not null
#  display_phone :string
#  provider      :string           not null
#  purpose       :string           not null
#  created_at    :datetime         not null
#  updated_at    :datetime         not null
#  account_id    :bigint           not null
#  external_id   :string           not null
#
# Indexes
#
#  index_whatsapp_numbers_on_account_id                (account_id)
#  index_whatsapp_numbers_on_provider_and_external_id  (provider,external_id) UNIQUE
#
# Foreign Keys
#
#  fk_rails_...  (account_id => accounts.id)
#
class WhatsappNumber < ApplicationRecord
  PURPOSES  = %w[private groups].freeze
  PROVIDERS = %w[cloud evolution].freeze

  belongs_to :account
  has_many :whatsapp_conversations, dependent: :restrict_with_error

  encrypts :access_token

  validates :purpose, inclusion: { in: PURPOSES }
  validates :provider, inclusion: { in: PROVIDERS }
  validates :external_id, presence: true, uniqueness: { scope: :provider }

  scope :active, -> { where(active: true) }
  scope :official_private, -> { active.where(purpose: 'private', provider: 'cloud') }

  # external_id é o phone_number_id (cloud) ou o nome da instância (evolution).
  def cloud?
    provider == 'cloud'
  end

  # Enquanto a conta não tem token próprio, vale o da plataforma.
  def token
    access_token.presence || ENV['WHATSAPP_ACCESS_TOKEN']
  end
end
