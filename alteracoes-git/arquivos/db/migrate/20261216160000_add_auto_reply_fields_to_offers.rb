# frozen_string_literal: true

class AddAutoReplyFieldsToOffers < ActiveRecord::Migration[7.0]
  def change
    add_column :offers, :stock_quantity, :integer
    add_column :offers, :keywords, :string, array: true, default: [], null: false
    add_column :offers, :auto_reply_text, :text

    add_index :offers, :keywords, using: 'gin'
  end
end
