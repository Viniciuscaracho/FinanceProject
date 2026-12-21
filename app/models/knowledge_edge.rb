# frozen_string_literal: true

# == Schema Information
#
# Table name: knowledge_edges
#
#  id             :bigint           not null, primary key
#  label          :string
#  created_at     :datetime         not null
#  updated_at     :datetime         not null
#  source_node_id :bigint           not null
#  target_node_id :bigint           not null
#  user_id        :bigint           not null
#
# Indexes
#
#  idx_knowledge_edges_unique_pair          (user_id,source_node_id,target_node_id) UNIQUE
#  index_knowledge_edges_on_source_node_id  (source_node_id)
#  index_knowledge_edges_on_target_node_id  (target_node_id)
#  index_knowledge_edges_on_user_id         (user_id)
#
# Foreign Keys
#
#  fk_rails_...  (source_node_id => knowledge_nodes.id)
#  fk_rails_...  (target_node_id => knowledge_nodes.id)
#  fk_rails_...  (user_id => users.id)
#
class KnowledgeEdge < ApplicationRecord
  belongs_to :user
  belongs_to :source_node, class_name: 'KnowledgeNode'
  belongs_to :target_node, class_name: 'KnowledgeNode'
end
