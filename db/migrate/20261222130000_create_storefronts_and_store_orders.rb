# frozen_string_literal: true

# Loja por link: uma vitrine pública por conta e os pedidos que chegam por ela.
class CreateStorefrontsAndStoreOrders < ActiveRecord::Migration[7.0]
  def change
    create_table :storefronts do |t|
      t.references :account, null: false, foreign_key: true, index: { unique: true }
      t.string :slug, null: false
      t.string :title, null: false
      t.text :description
      t.string :whatsapp_phone
      t.string :pix_key
      t.boolean :active, null: false, default: false
      t.timestamps
    end
    add_index :storefronts, :slug, unique: true

    create_table :store_orders do |t|
      t.references :account, null: false, foreign_key: true
      t.references :contact, foreign_key: { to_table: :people, on_delete: :nullify }
      t.references :financial_transaction, foreign_key: { to_table: :transactions, on_delete: :nullify }
      t.string :token, null: false
      t.string :status, null: false, default: 'awaiting_receipt'
      t.string :customer_name, null: false
      t.string :customer_phone, null: false
      t.text :note
      t.jsonb :items, null: false, default: []
      t.bigint :total_cents, null: false
      t.datetime :receipt_sent_at
      t.datetime :confirmed_at
      t.timestamps
    end
    add_index :store_orders, :token, unique: true
    add_index :store_orders, %i[account_id status created_at]
  end
end
