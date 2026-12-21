# frozen_string_literal: true

class CreateWhatsappGroupMessages < ActiveRecord::Migration[7.0]
  def change
    create_table :whatsapp_group_messages do |t|
      t.references :account,        null: false, foreign_key: true
      t.references :whatsapp_group, null: false, foreign_key: true
      t.bigint     :contact_id

      t.string   :sender_jid,       null: false
      t.string   :sender_phone
      t.string   :sender_push_name
      t.boolean  :from_me,          null: false, default: false
      t.string   :message_type,     null: false, default: 'text'
      t.text     :body
      t.string   :wamid
      t.datetime :received_at,      null: false
      t.jsonb    :raw,              null: false, default: {}

      t.timestamps
    end

    add_index :whatsapp_group_messages, [:account_id, :wamid], unique: true
    add_index :whatsapp_group_messages, [:whatsapp_group_id, :created_at], name: 'idx_wg_messages_on_group_and_created_at'
    add_index :whatsapp_group_messages, :contact_id
    add_foreign_key :whatsapp_group_messages, :people, column: :contact_id
  end
end
