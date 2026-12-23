# frozen_string_literal: true

# Preço promocional com validade no produto, e validade no criativo que o anuncia.
class AddPromotions < ActiveRecord::Migration[7.0]
  def change
    add_column :offers, :promo_price_cents, :bigint
    add_column :offers, :promo_ends_on, :date
    add_column :creatives, :ends_on, :date
  end
end
