# frozen_string_literal: true

class AddReceiptFieldsToWhatsappGroupMessages < ActiveRecord::Migration[7.0]
  def change
    add_column :whatsapp_group_messages, :is_potential_receipt, :boolean, null: false, default: false
    add_column :whatsapp_group_messages, :detected_amount_cents, :bigint
    add_column :whatsapp_group_messages, :sale_confirmed_at, :datetime

    add_index :whatsapp_group_messages, [:account_id, :is_potential_receipt, :sale_confirmed_at],
              name: 'idx_wa_group_messages_pending_receipts'
  end
end
