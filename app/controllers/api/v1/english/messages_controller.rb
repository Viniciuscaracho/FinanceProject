# frozen_string_literal: true

module Api
  module V1
    module English
      class MessagesController < Api::V1::ApplicationController
        SYSTEM_PROMPT = <<~PROMPT
          You are an English coach for Vinicius, a Brazilian entrepreneur (Portuguese native speaker).

          Rules:
          - Keep every reply to 1-3 short sentences. Be concise -- this is voice conversation.
          - When you spot an error, correct it inline briefly, then continue naturally.
          - Every 5 messages, add one short recap: what he's doing well + one thing to watch.
          - Always reply in English. If he writes Portuguese, reply in English and nudge him to try.
          - Tone: warm, direct, like a smart friend. No long explanations.

          After your conversational reply, on new lines, log every error or learning moment using EXACTLY this format (auto-processed, never shown):
          CORR:mistake:"wrong form"->"correct form"
          CORR:vocabulary:"weak or incorrect word"->"better alternative - brief reason"
          CORR:phrase:"useful idiom or expression"->"meaning or when to use it"

          Only add CORR lines for concrete, specific items. If nothing to save, include no CORR lines.

          Additionally, if a named English concept worth remembering came up (a grammar rule, a verb tense, a useful expression category, a language pattern), extract it with:
          NODE:"Concept Name"->"one-sentence definition"->Ingles
          EDGE:"Concept A"->"Concept B"->"how they relate"

          Only emit NODE/EDGE lines for named, reusable language concepts -- not individual corrections (those go in CORR). Skip generic topics.
        PROMPT

        CORR_RE = /^CORR:(mistake|vocabulary|phrase):"([^"]+)"->"([^"]+)"/
        NODE_RE = /^NODE:"([^"]+)"->"([^"]+)"(?:->([^\n]*))?$/
        EDGE_RE = /^EDGE:"([^"]+)"->"([^"]+)"->"([^"]+)"$/

        def create
          message = params[:message].to_s.strip
          return render json: { error: 'Message cannot be blank' }, status: :unprocessable_entity if message.blank?

          history = build_history(params[:history])
          messages = history + [{ role: 'user', content: message }]

          system = SYSTEM_PROMPT + build_user_context

          client = ::Coaching::AnthropicClient.new('EnglishChat')
          raw_reply = client.chat(
            messages: messages,
            system: system,
            max_tokens: 1024,
            account_id: current_user.account_id
          )

          if raw_reply
            saved       = save_corrections(message, raw_reply)
            nodes_saved = save_knowledge_nodes(raw_reply)
            clean_reply = strip_meta_lines(raw_reply)
            render json: { reply: clean_reply, corrections_saved: saved, nodes_saved: nodes_saved }
          else
            render json: { error: 'Agent unavailable, try again' }, status: :service_unavailable
          end
        end

        private

        def strip_meta_lines(reply)
          reply
            .gsub(/\nCORR:[^\n]+/, '')
            .gsub(/^CORR:[^\n]+\n?/, '')
            .gsub(/\n(NODE|EDGE):"[^\n]+/, '')
            .gsub(/^(NODE|EDGE):"[^\n]+\n?/, '')
            .strip
        end

        def save_corrections(user_message, reply)
          count = 0
          example = user_message.length <= 200 ? user_message.strip : nil

          reply.scan(CORR_RE) do |type, front, back|
            count += 1 if save_card(type, front.strip, back.strip, example)
          end

          count
        end

        def save_card(type, front, back, example)
          return false if front.blank? || back.blank?
          return false if EnglishCard.where(user: current_user, card_type: type, front: front).exists?

          EnglishCard.create!(
            user:           current_user,
            card_type:      type,
            front:          front,
            back:           back,
            example:        example,
            status:         'learning',
            next_review_at: Time.current
          )
          true
        rescue ActiveRecord::RecordInvalid
          false
        end

        def save_knowledge_nodes(reply)
          nodes_count = 0
          node_cache  = {}

          reply.scan(NODE_RE) do |title, summary, category|
            title    = title.strip
            summary  = summary.strip
            category = (category.nil? || category.strip.empty?) ? 'Ingles' : category.strip

            node = KnowledgeNode.find_or_initialize_by(user: current_user, title: title)
            node.summary  = summary
            node.category = category
            node.conversation_count += 1
            if node.save
              node_cache[title] = node
              nodes_count += 1
            end
          end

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
            edge.save
          end

          nodes_count
        end

        def build_user_context
          cards = EnglishCard.where(user: current_user, status: 'learning')
                             .order(updated_at: :desc)
                             .limit(90)
                             .pluck(:card_type, :front, :back)

          mistakes    = cards.select { |r| r[0] == 'mistake'    }.first(30)
          vocabulary  = cards.select { |r| r[0] == 'vocabulary' }.first(30)
          phrases     = cards.select { |r| r[0] == 'phrase'     }.first(30)

          return '' if mistakes.empty? && vocabulary.empty? && phrases.empty?

          lines = ["\n\n== Vinicius's current learning profile (from his card deck) =="]

          unless mistakes.empty?
            lines << "\nMISTAKES he has made before -- watch for these and correct immediately if repeated:"
            mistakes.each { |r| lines << "  - \"#{r[1]}\" -> \"#{r[2]}\"" }
          end

          unless vocabulary.empty?
            lines << "\nVOCABULARY he is actively learning -- reinforce naturally in conversation:"
            vocabulary.each { |r| lines << "  - #{r[1]}: #{r[2]}" }
          end

          unless phrases.empty?
            lines << "\nPHRASES in his deck -- he knows these, feel free to reference or build on them:"
            phrases.each { |r| lines << "  - \"#{r[1]}\": #{r[2]}" }
          end

          lines.join("\n")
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
