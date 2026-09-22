# frozen_string_literal: true

# == Schema Information
#
# Table name: knowledge_nodes
#
#  id                 :bigint           not null, primary key
#  title              :string           not null
#  summary            :text
#  category           :string
#  conversation_count :integer          default(0), not null
#  user_id            :bigint           not null
#  created_at         :datetime         not null
#  updated_at         :datetime         not null
#
class KnowledgeNode < ApplicationRecord
  belongs_to :user

  has_many :outgoing_edges, class_name: 'KnowledgeEdge', foreign_key: :source_node_id, dependent: :destroy
  has_many :incoming_edges, class_name: 'KnowledgeEdge', foreign_key: :target_node_id, dependent: :destroy

  has_many :connected_nodes, through: :outgoing_edges, source: :target_node

  scope :for_user,      ->(user)     { where(user: user) }
  scope :by_category,   ->(category) { where(category: category) }
  scope :recent,                      -> { order(updated_at: :desc) }
end
