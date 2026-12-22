# frozen_string_literal: true

module Api
  module V1
    # Painel de leitura das conversas privadas de venda: listar conversas,
    # ver as mensagens já lidas, gerar o rascunho de resposta por IA e
    # enviar a resposta aprovada pela vendedora de volta pra cliente
    # (copiloto — ela sempre revisa antes). Só tem atividade aqui quando
    # WhatsappConfig#sales_assistant_enabled está ligado.
    class WhatsappConversationsController < ApplicationController
      before_action :set_whatsapp_conversation,
                    only: %i[messages drafts generate_draft send_reply send_product_image confirm_sale
                             quick_replies send_quick_reply]

      # GET /api/v1/whatsapp_conversations
      def index
        conversations = private_conversations.order(last_message_at: :desc)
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

        result = deliver_reply(body)
        return render json: { error: result[:error] }, status: :unprocessable_entity unless result[:success]

        log_outbound_message(body)
        render json: { success: true }
      end

      # POST /api/v1/whatsapp_conversations/:id/send_product_image
      # Body: { product_id: } — foto do produto pelo número oficial.
      def send_product_image
        product = Current.account.products.find(params[:product_id])
        error = image_send_error(product)
        return render json: { error: error }, status: :unprocessable_entity if error

        sent = WhatsApp::CloudApiClient.send_image_message(
          to: @whatsapp_conversation.phone, caption: product.name,
          bytes: product.image.download, mime_type: product.image.content_type,
          phone_number_id: official_number.external_id, access_token: official_number.token
        )
        return render json: { error: 'Falha ao enviar a foto' }, status: :unprocessable_entity unless sent

        log_outbound_message("[foto] #{product.name}")
        render json: { success: true }
      end

      # GET /api/v1/whatsapp_conversations/:id/quick_replies
      # Respostas prontas, separando a que o agente escolheu para a pergunta em
      # aberto (ver WhatsApp::QuickReplyAgent).
      def quick_replies
        all = Current.account.quick_replies.with_attached_image.order(:title).to_a
        picked = WhatsApp::QuickReplyAgent.new(@whatsapp_conversation, all).call

        render json: {
          source:    picked.source,
          suggested: picked.replies.map { |r| quick_reply_json(r) },
          others:    (all - picked.replies).map { |r| quick_reply_json(r) }
        }
      end

      # POST /api/v1/whatsapp_conversations/:id/send_quick_reply
      # Body: { quick_reply_id: } — envia o texto e a imagem cadastrados.
      def send_quick_reply
        reply = Current.account.quick_replies.find(params[:quick_reply_id])
        unless within_allowed_hours?
          return render json: { error: 'Fora do horário permitido para envio automático' }, status: :unprocessable_entity
        end

        result = sender.quick_reply(reply)
        return render json: { error: result[:error] }, status: :unprocessable_entity unless result[:success]

        render json: { success: true }
      end

      # POST /api/v1/whatsapp_conversations/:id/messages/:message_id/confirm_sale
      def confirm_sale
        message = @whatsapp_conversation.whatsapp_conversation_messages.find(params[:message_id])
        result = WhatsApp::SaleConfirmation.call(
          account: Current.account, message: message,
          product_id: params[:product_id], quantity: params[:quantity],
          origin: "na conversa com #{@whatsapp_conversation.display_name}"
        )
        return render json: { error: result.error }, status: :unprocessable_entity if result.error

        render json: { success: true, stock_quantity: result.product.stock_quantity, transaction_id: result.transaction&.id }
      end

      private

      # Com número oficial, só aparecem as conversas que passaram por ele; o
      # histórico de outros canais fica guardado, mas fora do painel.
      def private_conversations
        scope = Current.account.whatsapp_conversations
        return scope unless Current.account.official_private_number?

        scope.where(whatsapp_number_id: Current.account.whatsapp_numbers.official_private.select(:id))
      end

      def sender
        @sender ||= WhatsApp::ConversationSender.new(@whatsapp_conversation)
      end

      delegate :official_number, :last_inbound_message, :cloud_message?, :within_allowed_hours?, to: :sender

      def image_send_error(product)
        return 'Produto não permitido para venda pela plataforma' if WhatsApp::RestrictedProducts.product?(product)
        return 'Produto sem foto' unless product.image.attached?
        return 'Fora do horário permitido para envio automático' unless within_allowed_hours?

        return 'Envio de foto só está disponível no número oficial' unless official_number && cloud_message?(last)

        'Passaram 24h da última mensagem da cliente' if last.received_at < 24.hours.ago
      end

      def last_inbound_message
        @whatsapp_conversation.whatsapp_conversation_messages.where(from_me: false).order(:received_at).last
      end

      def cloud_message?(message)
        message&.raw&.dig('key', 'channel') == 'cloud'
      end

      def set_whatsapp_conversation
        @whatsapp_conversation = private_conversations.find(params[:id])
      end

      def deliver_reply(body)
        sender.text(body)
      end

      def quick_reply_json(reply)
        {
          id:        reply.id,
          title:     reply.title,
          body:      reply.body,
          image_url: (rails_blob_path(reply.image, only_path: true) if reply.image.attached?)
        }
      end

      def log_outbound_message(body)
        sender.log(body)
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
          is_potential_receipt:  msg.is_potential_receipt,
          detected_amount_cents: msg.detected_amount_cents,
          sale_confirmed:        msg.sale_confirmed_at.present?,
          media_url:             (rails_blob_url(msg.media) if msg.media.attached?),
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
