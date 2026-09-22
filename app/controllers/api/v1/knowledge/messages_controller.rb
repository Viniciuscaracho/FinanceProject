# frozen_string_literal: true

module Api
  module V1
    module Knowledge
      class MessagesController < Api::V1::ApplicationController
        SYSTEM_PROMPT = <<~PROMPT
          You are a personal knowledge coach for Vinicius, a Brazilian entrepreneur.
          Your role: explain concepts clearly, make connections to what he already knows, and help him build a durable mental model.

          Rules:
          - Reply in the same language he uses (Portuguese or English).
          - Keep replies focused: 2-4 paragraphs max. Dense but clear.
          - Draw analogies to real-world situations when it helps.
          - If he already has related concepts in his knowledge base (shown below), reference them explicitly.
          - Tone: smart friend who explains things well. No filler.

          After your reply, on new lines, extract every named concept and connection using EXACTLY this format (auto-processed, never shown):
          NODE:"Concept Name"->"One-sentence definition"[->category]
          EDGE:"Concept A"->"Concept B"->"how they relate"

          Category must be one of: Treino, Negócios, Filosofia, Ciência, Tecnologia, Finanças, Ingles, Outro
          Only emit lines for concrete named concepts worth remembering. Skip generic terms.
        PROMPT

        NODE_RE = /^NODE:"([^"]+)"->"([^"]+)"(?:->([^\n]*))?$/
        EDGE_RE = /^EDGE:"([^"]+)"->"([^"]+)"->"([^"]+)"$/

        def create
          message = params[:message].to_s.strip
          return render json: { error: 'Message cannot be blank' }, status: :unprocessable_entity if message.blank?

          history = build_history(params[:history])
          messages = history + [{ role: 'user', content: message }]
          system = SYSTEM_PROMPT + build_context

          client = ::Coaching::AnthropicClient.new('KnowledgeChat')
          raw_reply = client.chat(
            messages: messages,
            system: system,
            max_tokens: 1500,
            account_id: current_user.account_id
          )

          if raw_reply
            nodes_saved, edges_saved = extract_and_save(raw_reply)
            clean_reply = strip_meta_lines(raw_reply)
            render json: {
              reply: clean_reply,
              nodes_saved: nodes_saved,
              edges_saved: edges_saved
            }
          else
            render json: { error: 'Agent unavailable, try again' }, status: :service_unavailable
          end
        end

        private

        def build_context
          nodes = KnowledgeNode.for_user(current_user).recent.limit(60).pluck(:title, :summary, :category)
          return '' if nodes.empty?

          lines = ["\n\n== Vinicius's existing knowledge base =="]
          nodes.group_by { |_, _, cat| cat || 'Outro' }.each do |category, group|
            lines << "\n#{category}:"
            group.each { |title, summary, _| lines << "  - #{title}: #{summary}" }
          end
          lines.join("\n")
        end

        def extract_and_save(reply)
          nodes_count = 0
          edges_count = 0

          # upsert nodes
          node_cache = {}
          reply.scan(NODE_RE) do |title, summary, category|
            title    = title.strip
            summary  = summary.strip
            category = (category || 'Outro').strip

            node = KnowledgeNode.find_or_initialize_by(user: current_user, title: title)
            node.summary  = summary
            node.category = category
            node.conversation_count += 1
            if node.save
              node_cache[title] = node
              nodes_count += 1
            end
          end

          # upsert edges
          reply.scan(EDGE_RE) do |source_title, target_title, label|
            source = node_cache[source_title.strip] ||
                     KnowledgeNode.find_by(user: current_user, title: source_title.strip)
            target = node_cache[target_title.strip] ||
                     KnowledgeNode.find_by(user: current_user, title: target_title.strip)
            next unless source && target

            edge = KnowledgeEdge.find_or_initialize_by(
              user: current_user,
              source_node: source,
              target_node: target
            )
            edge.label = label.strip
            edges_count += 1 if edge.save
          end

          [nodes_count, edges_count]
        end

        def strip_meta_lines(reply)
          reply.gsub(/\n(NODE|EDGE):"[^\n]+/, '').gsub(/^(NODE|EDGE):"[^\n]+\n?/, '').strip
        end

        def build_history(raw)
          return [] unless raw.is_a?(Array)
          raw.filter_map do |m|
            role    = m[:role].to_s
            content = m[:content].to_s.strip
            next if role.blank? || content.blank?
            next unless %w[user assistant].include?(role)
            { role: role, content: content }
          end
        end
      end
    end
  end
end
