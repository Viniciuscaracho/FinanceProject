# frozen_string_literal: true

# == Schema Information
#
# Table name: offers
#
#  id                  :bigint           not null, primary key
#  auto_reply_text     :text
#  cost_price_cents    :bigint           default(0), not null
#  currency            :string           default("BRL"), not null
#  data                :jsonb            not null
#  description         :text
#  discarded_at        :datetime
#  enabled             :string           default("t"), not null
#  internal_code       :string
#  keywords            :string           default([]), not null, is an Array
#  meeting_url         :string
#  metadata            :jsonb            not null
#  modality            :integer          default(0), not null
#  name                :string           not null
#  offer_type_cd       :integer
#  selling_price_cents :bigint           default(0), not null
#  stock_quantity      :integer
#  type                :string           not null
#  unit                :string
#  created_at          :datetime         not null
#  updated_at          :datetime         not null
#  account_id          :bigint           not null
#
# Indexes
#
#  index_offers_on_account_id                            (account_id)
#  index_offers_on_account_id_and_discarded_at           (account_id,discarded_at)
#  index_offers_on_account_id_and_enabled                (account_id,enabled)
#  index_offers_on_account_id_and_internal_code          (account_id,internal_code)
#  index_offers_on_account_id_and_type                   (account_id,type)
#  index_offers_on_discarded_at_and_type_and_account_id  (discarded_at,type,account_id)
#  index_offers_on_keywords                              (keywords) USING gin
#
# Foreign Keys
#
#  fk_rails_...  (account_id => accounts.id)
#
class Product < Offer
  include Discardable

  has_one_attached :image

  monetize :cost_price_cents, with_model_currency: :currency
  monetize :selling_price_cents, with_model_currency: :currency

  validates :name, presence: true
  validates :stock_quantity, numericality: { greater_than_or_equal_to: 0 }, allow_nil: true
  validates :cost_price_cents, numericality: { greater_than_or_equal_to: 0, less_than_or_equal_to: 999_999_999_999 }, allow_blank: true
  validates :selling_price_cents, numericality: { greater_than_or_equal_to: 0, less_than_or_equal_to: 999_999_999_999 }, allow_blank: true

  validate :valid_promotion

  scope :in_stock, -> { where('stock_quantity > 0') }

  # A validade é o dia inteiro, no horário de Brasília.
  def self.today
    Time.current.in_time_zone('America/Sao_Paulo').to_date
  end

  def promo_active?
    promo_price_cents.to_i.positive? && promo_ends_on.present? && promo_ends_on >= self.class.today &&
      promo_price_cents < selling_price_cents
  end

  # O preço que vale agora: loja, pedidos e IA usam este.
  def current_price_cents
    promo_active? ? promo_price_cents : selling_price_cents
  end

  def selling_price_cents=(value)
    super(TransactionsHelper.parse_str_to_cents(value: value.presence || 0))
  end

  def keywords=(value)
    super(Array(value).map { |k| k.to_s.strip.downcase }.reject(&:blank?).uniq)
  end

  private

  # Só confere quando a promoção muda, para uma promoção antiga não travar a edição.
  def valid_promotion
    return unless will_save_change_to_promo_price_cents? || will_save_change_to_promo_ends_on?
    return if promo_price_cents.blank? && promo_ends_on.blank?

    if promo_price_cents.to_i <= 0 || promo_ends_on.blank?
      errors.add(:base, 'A promoção precisa de preço e data de validade')
    elsif promo_price_cents >= selling_price_cents.to_i
      errors.add(:base, 'O preço promocional precisa ser menor que o preço normal')
    elsif promo_ends_on < self.class.today
      errors.add(:base, 'A validade da promoção já passou')
    end
  end
end
