# frozen_string_literal: true

module Api
  module V1
    # Painel de leitura dos grupos de WhatsApp monitorados: listar grupos
    # vistos, ligar/desligar monitoramento por grupo, ver as mensagens já
    # lidas, gerar o resumo por IA e enviar a resposta aprovada pela
    # vendedora de volta pro grupo (copiloto — ela sempre revisa antes).
    class WhatsappGroupsController < ApplicationController
      SYNC_NAMES_BATCH = 5

      before_action :set_whatsapp_group, only: %i[update messages summarize summaries send_reply]

      # GET /api/v1/whatsapp_groups
      def index
        groups = Current.account.whatsapp_groups.visible.order(last_message_at: :desc)
        render json: groups.map { |g| group_json(g) }
      end

      # PATCH /api/v1/whatsapp_groups/:id
      # Body: { whatsapp_group: { monitored: true, name: "Promoção Verão" } }
      def update
        if @whatsapp_group.update(whatsapp_group_params)
          render json: group_json(@whatsapp_group)
        else
          render json: { errors: @whatsapp_group.errors.full_messages }, status: :unprocessable_entity
        end
      end

      # POST /api/v1/whatsapp_groups/sync_names
      # Preenche o nome dos grupos que ainda aparecem só com o jid. Em lotes,
      # pra requisição não estourar o tempo; grupos novos já ganham nome
      # sozinhos (FetchGroupNameJob).
      def sync_names
        unnamed = Current.account.whatsapp_groups.visible.where(name: [nil, ''])
                         .order(last_message_at: :desc).limit(SYNC_NAMES_BATCH).to_a
        named = unnamed.count { |group| WhatsApp::FetchGroupNameJob.perform_now(group.id) }

        if unnamed.any? && named.zero?
          return render json: { error: 'Não foi possível buscar os nomes dos grupos' }, status: :unprocessable_entity
        end

        render json: { success: true }
      end

      # GET /api/v1/whatsapp_groups/:id/messages
      def messages
        limit = params[:limit].present? ? params[:limit].to_i.clamp(1, 200) : 50
        scope = @whatsapp_group.whatsapp_group_messages.includes(:contact).order(created_at: :desc).limit(limit)
        render json: scope.map { |m| message_json(m) }
      end

      # POST /api/v1/whatsapp_groups/:id/summarize
      # Gera (ou atualiza) o resumo das mensagens novas desde o último resumo.
      def summarize
        summary = WhatsApp::GroupSummaryService.new(@whatsapp_group).call
        render json: summary_json(summary)
      end

      # GET /api/v1/whatsapp_groups/:id/summaries
      def summaries
        limit = params[:limit].present? ? params[:limit].to_i.clamp(1, 50) : 10
        scope = @whatsapp_group.whatsapp_group_summaries.recent.limit(limit)
        render json: scope.map { |s| summary_json(s) }
      end

      # POST /api/v1/whatsapp_groups/:id/send_reply
      # Body: { body: "texto revisado por ela" }
      # Copiloto: a vendedora revisou/editou o rascunho e aprovou o envio.
      # Manda de volta PRO GRUPO (risco aceito) e grava o envio como uma
      # mensagem from_me, pra aparecer no histórico e em resumos futuros.
      def send_reply
        if @whatsapp_group.shared?
          return render json: { error: 'Responda pelo seu próprio WhatsApp' }, status: :forbidden
        end

        body = params[:body].to_s.strip
        return render json: { error: 'Mensagem vazia' }, status: :unprocessable_entity if body.blank?
        unless within_allowed_hours?
          return render json: { error: 'Fora do horário permitido para envio automático' }, status: :unprocessable_entity
        end

        result = WhatsApp::EvolutionApiClient.send_group_message(
          account: Current.account, group_jid: @whatsapp_group.group_jid, message: body
        )
        return render json: { error: result[:error] }, status: :unprocessable_entity unless result[:success]

        log_outbound_message(body)
        render json: { success: true }
      end

      private

      def set_whatsapp_group
        @whatsapp_group = Current.account.whatsapp_groups.visible.find(params[:id])
      end

      # Respeita o mesmo horário configurado pra automações de WhatsApp da
      # conta (WhatsappConfig#allowed_hours_*). Sem config, não bloqueia —
      # mas reduz o padrão de "bot mandando mensagem de madrugada" quando
      # a conta configurar isso.
      def within_allowed_hours?
        config = Current.account.whatsapp_config
        return true unless config

        hour = Time.current.hour
        hour >= config.allowed_hours_start && hour < config.allowed_hours_end
      end

      def log_outbound_message(body)
        config = Current.account.whatsapp_config
        ActsAsTenant.with_tenant(Current.account) do
          WhatsappGroupMessage.create!(
            account:     Current.account,
            whatsapp_group: @whatsapp_group,
            sender_jid:  config&.connected_phone.presence || 'me',
            from_me:     true,
            message_type: 'text',
            body:        body,
            received_at: Time.current
          )
        end
      rescue StandardError => e
        Rails.logger.error "[WhatsappGroupsController] falha ao registrar envio: #{e.class}: #{e.message}"
      end

      def whatsapp_group_params
        params.require(:whatsapp_group).permit(:monitored, :name)
      end

      def group_json(group)
        {
          id:                 group.id,
          group_jid:          group.group_jid,
          name:               group.display_name,
          monitored:          group.monitored,
          shared:             group.shared?,
          last_message_at:    group.last_message_at&.iso8601,
          last_summarized_at: group.last_summarized_at&.iso8601,
          unread_count:       group.unread_messages_count
        }
      end

      def message_json(msg)
        {
          id:                   msg.id,
          sender:               msg.sender_label,
          from_me:              msg.from_me,
          message_type:         msg.message_type,
          body:                 msg.body,
          product_name:         msg.product&.name,
          is_potential_receipt: msg.is_potential_receipt,
          detected_amount_cents: msg.detected_amount_cents,
          sale_confirmed:       msg.sale_confirmed?,
          media_url:            message_media_url(msg),
          received_at:          msg.received_at&.iso8601,
          created_at:           msg.created_at.iso8601
        }
      end

      def message_media_url(msg)
        return nil unless msg.media&.attached?

        rails_blob_url(msg.media)
      rescue StandardError
        nil
      end

      def summary_json(summary)
        {
          id:                summary.id,
          summary_text:      summary.summary_text,
          highlights:        summary.highlights,
          messages_count:    summary.messages_count,
          period_start:      summary.period_start&.iso8601,
          period_end:        summary.period_end&.iso8601,
          mentioned_products: mentioned_products_json(summary),
          created_at:        summary.persisted? ? summary.created_at.iso8601 : nil
        }
      end

      # Busca os produtos do catálogo mencionados nas mensagens resumidas,
      # com os dados ATUAIS do catálogo (se a foto/texto mudar depois, o
      # resumo antigo passa a refletir a versão nova — de propósito, pra
      # nunca mostrar uma foto/texto desatualizado).
      def mentioned_products_json(summary)
        ids = Array(summary.mentioned_product_ids)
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
