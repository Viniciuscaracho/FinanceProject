# frozen_string_literal: true

# == Schema Information
#
# Table name: creatives
#
#  id          :bigint           not null, primary key
#  active      :boolean          default(TRUE), not null
#  description :text             not null
#  ends_on     :date
#  title       :string           not null
#  created_at  :datetime         not null
#  updated_at  :datetime         not null
#  account_id  :bigint           not null
#
# Indexes
#
#  index_creatives_on_account_id  (account_id)
#
# Foreign Keys
#
#  fk_rails_...  (account_id => accounts.id)
#
class Creative < ApplicationRecord
  MAX_PER_ACCOUNT = 50

  acts_as_tenant :account

  belongs_to :account
  has_one_attached :image

  before_validation :normalize

  validates :title, presence: true, length: { maximum: 60 }
  # É por este texto que a IA escolhe a imagem.
  validates :description, presence: true, length: { maximum: 300 }
  validate :has_image
  validate :account_limit, on: :create

  # Anúncio de promoção que acabou não pode mais ser enviado.
  def expired?
    ends_on.present? && ends_on < Product.today
  end

  private

  def normalize
    self.title = title.to_s.squish
    self.description = description.to_s.squish
  end

  def has_image
    errors.add(:base, 'Envie a imagem do criativo') unless image.attached?
  end

  def account_limit
    return unless account && Creative.where(account_id: account_id).count >= MAX_PER_ACCOUNT

    errors.add(:base, "O limite é de #{MAX_PER_ACCOUNT} criativos")
  end
end
