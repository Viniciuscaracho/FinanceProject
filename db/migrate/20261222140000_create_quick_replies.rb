# frozen_string_literal: true

# Respostas prontas que a vendedora cadastra por tipo de dúvida.
class CreateQuickReplies < ActiveRecord::Migration[7.0]
  def change
    create_table :quick_replies do |t|
      t.references :account, null: false, foreign_key: true
      t.string :title, null: false
      t.string :keywords, array: true, null: false, default: []
      t.text :body
      t.boolean :show_in_store, null: false, default: true
      t.timestamps
    end
  end
end
