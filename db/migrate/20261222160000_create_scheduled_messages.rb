# frozen_string_literal: true

# Mensagens que a vendedora programa para clientes escolhidas.
class CreateScheduledMessages < ActiveRecord::Migration[7.0]
  def change
    create_table :scheduled_messages do |t|
      t.references :account, null: false, foreign_key: true
      t.string :title, null: false
      t.text :body, null: false
      t.bigint :conversation_ids, array: true, null: false, default: []
      t.string :frequency, null: false, default: 'once'
      t.datetime :next_run_at, null: false
      t.boolean :active, null: false, default: true
      t.datetime :last_run_at
      t.integer :last_sent_count, null: false, default: 0
      t.integer :last_failed_count, null: false, default: 0
      t.string :last_error
      t.timestamps

      t.index %i[active next_run_at]
    end
  end
end
