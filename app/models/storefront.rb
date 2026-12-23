# frozen_string_literal: true

# == Schema Information
#
# Table name: storefronts
#
#  id                :bigint           not null, primary key
#  active            :boolean          default(FALSE), not null
#  card_installments :integer
#  card_payment_link :string
#  description       :text
#  pix_key           :string
#  slug              :string           not null
#  title             :string           not null
#  whatsapp_phone    :string
#  created_at        :datetime         not null
#  updated_at        :datetime         not null
#  account_id        :bigint           not null
#
# Indexes
#
#  index_storefronts_on_account_id  (account_id) UNIQUE
#  index_storefronts_on_slug        (slug) UNIQUE
#
# Foreign Keys
#
#  fk_rails_...  (account_id => accounts.id)
#
class Storefront < ApplicationRecord
  belongs_to :account

  before_validation :normalize

  validates :account_id, uniqueness: true
  validates :title, presence: true, length: { maximum: 80 }
  validates :description, length: { maximum: 1000 }
  # Parcelas no cartão por link de pagamento; vazio = só Pix.
  validates :card_installments, numericality: { only_integer: true, in: 1..12 }, allow_nil: true
  # A cliente clica neste endereço para pagar: só https.
  validates :card_payment_link, length: { maximum: 500 },
                                format: { with: %r{\Ahttps://[^\s/?#@]+\.[^\s/?#@]+([/?#]\S*)?\z}i,
                                          message: 'precisa começar com https://' },
                                allow_nil: true
  validates :slug, presence: true, uniqueness: true,
                   format: { with: /\A[a-z0-9]+(-[a-z0-9]+)*\z/, message: 'aceita letras, números e hífen' },
                   length: { in: 3..40 }
  # Sem chave Pix ou WhatsApp a cliente não consegue pagar nem tirar dúvida.
  validates :pix_key, :whatsapp_phone, presence: true, if: :active?
  validates :whatsapp_phone, format: { with: /\A\d{12,13}\z/, message: 'precisa ter DDD e número' }, allow_blank: true

  def open?
    active? && !account.suspended? && account.discarded_at.nil?
  end

  def orders
    StoreOrder.where(account_id: account_id)
  end

  # O que aparece na vitrine.
  def products
    account.products.kept.where(enabled: 't').where('selling_price_cents > 0').order(:name).limit(200)
           .with_attached_image.to_a
  end

  private

  def normalize
    self.title = title.to_s.strip
    self.description = description.to_s.strip.presence
    self.slug = slug.to_s.parameterize
    self.pix_key = pix_key.to_s.strip.presence
    self.card_payment_link = card_payment_link.to_s.strip.presence
    digits = whatsapp_phone.to_s.gsub(/\D/, '')
    digits = "55#{digits}" if [10, 11].include?(digits.length)
    self.whatsapp_phone = digits.presence
  end
end
