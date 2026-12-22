# frozen_string_literal: true

class AddCardInstallmentsToStorefronts < ActiveRecord::Migration[7.0]
  def change
    # nil = a loja não aceita cartão.
    add_column :storefronts, :card_installments, :integer
  end
end
