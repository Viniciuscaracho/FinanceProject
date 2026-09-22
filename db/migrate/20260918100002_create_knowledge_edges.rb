# frozen_string_literal: true

class CreateKnowledgeEdges < ActiveRecord::Migration[7.0]
  def change
    create_table :knowledge_edges do |t|
      t.references :user,        null: false, foreign_key: true
      t.references :source_node, null: false, foreign_key: { to_table: :knowledge_nodes }
      t.references :target_node, null: false, foreign_key: { to_table: :knowledge_nodes }
      t.string :label

      t.timestamps
    end

    add_index :knowledge_edges, [:user_id, :source_node_id, :target_node_id], unique: true,
              name: 'idx_knowledge_edges_unique_pair'
  end
end
