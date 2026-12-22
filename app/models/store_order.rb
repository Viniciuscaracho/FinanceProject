# frozen_string_literal: true

# == Schema Information
#
# Table name: store_orders
#
#  id                       :bigint           not null, primary key
#  confirmed_at             :datetime
#  customer_name            :string           not null
#  customer_phone           :string           not null
#  items                    :jsonb            not null
#  note                     :text
#  receipt_sent_at          :datetime
#  status                   :string           default("awaiting_receipt"), not null
#  token                    :string           not null
#  total_cents              :bigint           not null
#  created_at               :datetime         not null
#  updated_at               :datetime         not null
#  account_id               :bigint           not null
#  contact_id               :bigint
#  financial_transaction_id :bigint
#
# Indexes
#
#  index_store_orders_on_account_id                            (account_id)
#  index_store_orders_on_account_id_and_status_and_created_at  (account_id,status,created_at)
#  index_store_orders_on_contact_id                            (contact_id)
#  index_store_orders_on_financial_transaction_id              (financial_transaction_id)
#  index_store_orders_on_token                                 (token) UNIQUE
#
# Foreign Keys
#
#  fk_rails_...  (account_id => accounts.id)
#  fk_rails_...  (contact_id => people.id) ON DELETE => nullify
#  fk_rails_...  (financial_transaction_id => transactions.id) ON DELETE => nullify
#
class StoreOrder < ApplicationRecord
  STATUSES = %w[awaiting_receipt receipt_sent confirmed cancelled].freeze

  acts_as_tenant :account

  belongs_to :account
  belongs_to :contact, optional: true
  belongs_to :financial_transaction, class_name: 'Transaction', optional: true

  has_one_attached :receipt
  has_secure_token :token, length: 32

  validates :status, inclusion: { in: STATUSES }
  validates :customer_name, presence: true, length: { maximum: 80 }
  validates :customer_phone, format: { with: /\A\d{10,13}\z/, message: 'precisa ter DDD e número' }
  validates :note, length: { maximum: 500 }
  validates :total_cents, numericality: { greater_than: 0 }

  STATUSES.each { |s| define_method("#{s}?") { status == s } }

  def open?
    awaiting_receipt? || receipt_sent?
  end

  def code
    id.to_s.rjust(4, '0')
  end
end
