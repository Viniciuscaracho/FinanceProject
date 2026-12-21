# frozen_string_literal: true

class CreateWhatsappConversations < ActiveRecord::Migration[7.0]
  def change
    create_table :whatsapp_conversations do |t|
      t.references :account, null: false, foreign_key: true
      t.bigint     :contact_id

      t.string   :phone,                    null: false
      t.string   :push_name
      t.datetime :last_message_at
      t.datetime :last_draft_generated_at

      t.timestamps
    end

    add_index :whatsapp_conversations, [:account_id, :phone], unique: true
    add_index :whatsapp_conversations, :contact_id
    add_foreign_key :whatsapp_conversations, :people, column: :contact_id
  end
end
