# frozen_string_literal: true

module Api
  module V1
    module Knowledge
      class NodesController < Api::V1::ApplicationController
        def index
          nodes = KnowledgeNode.for_user(current_user).recent

          edges = KnowledgeEdge.where(user: current_user)
                               .where(source_node_id: nodes.map(&:id))
                               .pluck(:source_node_id, :target_node_id, :label)

          render json: {
            nodes: nodes.map { |n| node_json(n) },
            edges: edges.map { |src, tgt, lbl| { source_id: src, target_id: tgt, label: lbl } }
          }
        end

        def destroy
          node = KnowledgeNode.for_user(current_user).find(params[:id])
          node.destroy
          render json: { ok: true }
        end

        private

        def node_json(node)
          {
            id:                 node.id,
            title:              node.title,
            summary:            node.summary,
            category:           node.category,
            conversation_count: node.conversation_count,
            created_at:         node.created_at.iso8601
          }
        end
      end
    end
  end
end
