# frozen_string_literal: true

class CreateWhatsappGroups < ActiveRecord::Migration[7.0]
  def change
    create_table :whatsapp_groups do |t|
      t.references :account, null: false, foreign_key: true

      t.string   :group_jid,         null: false
      t.string   :name
      t.boolean  :monitored,         null: false, default: false
      t.datetime :last_message_at
      t.datetime :last_summarized_at

      t.timestamps
    end

    add_index :whatsapp_groups, [:account_id, :group_jid], unique: true
  end
end
