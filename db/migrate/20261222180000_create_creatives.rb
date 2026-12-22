# frozen_string_literal: true

# Imagens da vendedora que a IA pode anexar às mensagens automáticas.
class CreateCreatives < ActiveRecord::Migration[7.0]
  def change
    create_table :creatives do |t|
      t.references :account, null: false, foreign_key: true
      t.string :title, null: false
      t.text :description, null: false
      t.boolean :active, null: false, default: true
      t.timestamps
    end
  end
end
