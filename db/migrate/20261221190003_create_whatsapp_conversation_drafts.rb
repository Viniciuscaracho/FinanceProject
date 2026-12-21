# frozen_string_literal: true

class CreateWhatsappConversationDrafts < ActiveRecord::Migration[7.0]
  def change
    create_table :whatsapp_conversation_drafts do |t|
      t.references :account,              null: false, foreign_key: true
      t.references :whatsapp_conversation, null: false, foreign_key: true

      t.text     :draft_text,      null: false
      t.integer  :messages_count, null: false, default: 0
      t.datetime :period_start
      t.datetime :period_end,     null: false
      t.bigint   :mentioned_product_ids, array: true, default: [], null: false

      t.timestamps
    end

    add_index :whatsapp_conversation_drafts, [:whatsapp_conversation_id, :created_at],
              name: 'idx_wa_conv_drafts_on_conversation_and_created_at'
  end
end
