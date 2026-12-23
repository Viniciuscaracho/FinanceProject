# frozen_string_literal: true

class AddCardPaymentLinkToStorefronts < ActiveRecord::Migration[7.0]
  def change
    add_column :storefronts, :card_payment_link, :string
  end
end
