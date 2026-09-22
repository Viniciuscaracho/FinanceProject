# frozen_string_literal: true

class CreateKnowledgeNodes < ActiveRecord::Migration[7.0]
  def change
    create_table :knowledge_nodes do |t|
      t.references :user, null: false, foreign_key: true
      t.string  :title,    null: false
      t.text    :summary
      t.string  :category
      t.integer :conversation_count, null: false, default: 0

      t.timestamps
    end

    add_index :knowledge_nodes, [:user_id, :title], unique: true
    add_index :knowledge_nodes, [:user_id, :category]
  end
end
