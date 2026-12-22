# frozen_string_literal: true

class AddProductToWhatsappGroupMessages < ActiveRecord::Migration[7.0]
  def change
    add_reference :whatsapp_group_messages, :product, null: true, foreign_key: { to_table: :offers }
  end
end
