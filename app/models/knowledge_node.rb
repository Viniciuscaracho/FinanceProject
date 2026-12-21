# frozen_string_literal: true

# == Schema Information
#
# Table name: knowledge_nodes
#
#  id                 :bigint           not null, primary key
#  category           :string
#  conversation_count :integer          default(0), not null
#  summary            :text
#  title              :string           not null
#  created_at         :datetime         not null
#  updated_at         :datetime         not null
#  user_id            :bigint           not null
#
# Indexes
#
#  index_knowledge_nodes_on_user_id               (user_id)
#  index_knowledge_nodes_on_user_id_and_category  (user_id,category)
#  index_knowledge_nodes_on_user_id_and_title     (user_id,title) UNIQUE
#
# Foreign Keys
#
#  fk_rails_...  (user_id => users.id)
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
