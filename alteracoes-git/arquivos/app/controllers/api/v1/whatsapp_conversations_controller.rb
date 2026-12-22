# frozen_string_literal: true

module Api
  module V1
    # Painel de leitura das conversas privadas de venda: listar conversas,
    # ver as mensagens já lidas, gerar o rascunho de resposta por IA e
    # enviar a resposta aprovada pela vendedora de volta pra cliente
    # (copiloto — ela sempre revisa antes). Só tem atividade aqui quando
    # WhatsappConfig#sales_assistant_enabled está ligado.
    class WhatsappConversationsController < ApplicationController
      before_action :set_whatsapp_conversation, only: %i[messages drafts generate_draft send_reply]

      # GET /api/v1/whatsapp_conversations
      def index
        conversations = Current.account.whatsapp_conversations.order(last_message_at: :desc)
        render json: conversations.map { |c| conversation_json(c) }
      end

      # GET /api/v1/whatsapp_conversations/:id/messages
      def messages
        limit = params[:limit].present? ? params[:limit].to_i.clamp(1, 200) : 50
        scope = @whatsapp_conversation.whatsapp_conversation_messages.order(created_at: :desc).limit(limit)
        render json: scope.map { |m| message_json(m) }
      end

      # POST /api/v1/whatsapp_conversations/:id/generate_draft
      # Gera (ou atualiza) o rascunho de resposta para as mensagens novas
      # desde o último rascunho.
      def generate_draft
        draft = WhatsApp::ConversationDraftService.new(@whatsapp_conversation).call
        render json: draft_json(draft)
      end

      # GET /api/v1/whatsapp_conversations/:id/drafts
      def drafts
        limit = params[:limit].present? ? params[:limit].to_i.clamp(1, 50) : 10
        scope = @whatsapp_conversation.whatsapp_conversation_drafts.recent.limit(limit)
        render json: scope.map { |d| draft_json(d) }
      end

      # POST /api/v1/whatsapp_conversations/:id/send_reply
      # Body: { body: "texto revisado por ela" }
      # Copiloto: a vendedora revisou/editou o rascunho e aprovou o envio.
      # Manda direto pra cliente e grava o envio como uma mensagem from_me,
      # pra aparecer no histórico e em rascunhos futuros.
      def send_reply
        body = params[:body].to_s.strip
        return render json: { error: 'Mensagem vazia' }, status: :unprocessable_entity if body.blank?
        unless within_allowed_hours?
          return render json: { error: 'Fora do horário permitido para envio automático' }, status: :unprocessable_entity
        end

        result = WhatsApp::EvolutionApiClient.send_message(
          account: Current.account, phone: @whatsapp_conversation.phone, message: body
        )
        return render json: { error: result[:error] }, status: :unprocessable_entity unless result[:success]

        log_outbound_message(body)
        render json: { success: true }
      end

      private

      def set_whatsapp_conversation
        @whatsapp_conversation = Current.account.whatsapp_conversations.find(params[:id])
      end

      # Mesma regra usada no envio pros grupos (WhatsappConfig#allowed_hours_*).
      def within_allowed_hours?
        config = Current.account.whatsapp_config
        return true unless config

        hour = Time.current.hour
        hour >= config.allowed_hours_start && hour < config.allowed_hours_end
      end

      def log_outbound_message(body)
        ActsAsTenant.with_tenant(Current.account) do
          WhatsappConversationMessage.create!(
            account:               Current.account,
            whatsapp_conversation: @whatsapp_conversation,
            from_me:               true,
            message_type:          'text',
            body:                  body,
            received_at:           Time.current
          )
        end
      rescue StandardError => e
        Rails.logger.error "[WhatsappConversationsController] falha ao registrar envio: #{e.class}: #{e.message}"
      end

      def conversation_json(conversation)
        {
          id:                      conversation.id,
          name:                    conversation.display_name,
          phone:                   conversation.phone,
          last_message_at:         conversation.last_message_at&.iso8601,
          last_draft_generated_at: conversation.last_draft_generated_at&.iso8601,
          unread_count:            conversation.unread_messages_count
        }
      end

      def message_json(msg)
        {
          id:           msg.id,
          sender:       msg.sender_label,
          from_me:      msg.from_me,
          message_type: msg.message_type,
          body:         msg.body,
          product_name: msg.product&.name,
          received_at:  msg.received_at&.iso8601,
          created_at:   msg.created_at.iso8601
        }
      end

      def draft_json(draft)
        {
          id:                 draft.id,
          draft_text:         draft.draft_text,
          messages_count:     draft.messages_count,
          period_start:       draft.period_start&.iso8601,
          period_end:         draft.period_end&.iso8601,
          mentioned_products: mentioned_products_json(draft),
          created_at:         draft.persisted? ? draft.created_at.iso8601 : nil
        }
      end

      # Mesmo raciocínio do resumo de grupo: busca os dados ATUAIS do
      # catálogo, pra nunca mostrar foto/texto desatualizado num rascunho
      # antigo.
      def mentioned_products_json(draft)
        ids = Array(draft.mentioned_product_ids)
        return [] if ids.empty?

        Current.account.products.where(id: ids).map do |p|
          {
            id:              p.id,
            name:            p.name,
            auto_reply_text: p.auto_reply_text,
            image_url:       product_image_url(p)
          }
        end
      end

      def product_image_url(product)
        return nil unless product.image&.attached?

        rails_blob_url(product.image)
      rescue StandardError
        nil
      end
    end
  end
end
