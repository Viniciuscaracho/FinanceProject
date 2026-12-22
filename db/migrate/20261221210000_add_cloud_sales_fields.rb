# frozen_string_literal: true

class AddCloudSalesFields < ActiveRecord::Migration[7.0]
  def change
    add_column :whatsapp_configs, :cloud_phone_number_id, :string
    add_index :whatsapp_configs, :cloud_phone_number_id, unique: true

    add_column :whatsapp_conversation_messages, :is_potential_receipt, :boolean, default: false, null: false
    add_column :whatsapp_conversation_messages, :detected_amount_cents, :integer
    add_column :whatsapp_conversation_messages, :sale_confirmed_at, :datetime
  end
end
