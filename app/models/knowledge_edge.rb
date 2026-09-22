# frozen_string_literal: true

# == Schema Information
#
# Table name: knowledge_edges
#
#  id             :bigint           not null, primary key
#  user_id        :bigint           not null
#  source_node_id :bigint           not null
#  target_node_id :bigint           not null
#  label          :string
#  created_at     :datetime         not null
#  updated_at     :datetime         not null
#
class KnowledgeEdge < ApplicationRecord
  belongs_to :user
  belongs_to :source_node, class_name: 'KnowledgeNode'
  belongs_to :target_node, class_name: 'KnowledgeNode'
end
