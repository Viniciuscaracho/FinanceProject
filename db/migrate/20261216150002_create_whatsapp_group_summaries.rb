# frozen_string_literal: true

class CreateWhatsappGroupSummaries < ActiveRecord::Migration[7.0]
  def change
    create_table :whatsapp_group_summaries do |t|
      t.references :account,        null: false, foreign_key: true
      t.references :whatsapp_group, null: false, foreign_key: true

      t.text     :summary_text,   null: false
      t.jsonb    :highlights,     null: false, default: []
      t.integer  :messages_count, null: false, default: 0
      t.datetime :period_start
      t.datetime :period_end,     null: false

      t.timestamps
    end

    add_index :whatsapp_group_summaries, [:whatsapp_group_id, :created_at], name: 'idx_wg_summaries_on_group_and_created_at'
  end
end
