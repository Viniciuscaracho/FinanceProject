# frozen_string_literal: true

class CreateWhatsappConversationMessages < ActiveRecord::Migration[7.0]
  def change
    create_table :whatsapp_conversation_messages do |t|
      t.references :account,              null: false, foreign_key: true
      t.references :whatsapp_conversation, null: false, foreign_key: true,
                                           index: { name: 'idx_wa_conv_messages_on_conversation_id' }

      t.boolean  :from_me,      null: false, default: false
      t.string   :message_type, null: false, default: 'text'
      t.text     :body
      t.string   :wamid
      t.datetime :received_at,  null: false
      t.jsonb    :raw,          null: false, default: {}

      t.timestamps
    end

    add_reference :whatsapp_conversation_messages, :product, null: true, foreign_key: { to_table: :offers }

    add_index :whatsapp_conversation_messages, [:account_id, :wamid], unique: true
    add_index :whatsapp_conversation_messages, [:whatsapp_conversation_id, :created_at],
              name: 'idx_wa_conv_messages_on_conversation_and_created_at'
  end
end
