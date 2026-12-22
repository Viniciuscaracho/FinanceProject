# frozen_string_literal: true

module Api
  module V1
    # Só o dono do sistema: escolhe quais grupos do número dele aparecem na
    # conta de cada cliente. Um grupo fica liberado pra no máximo uma conta.
    class AdminWhatsappGroupsController < ApplicationController
      before_action :authenticate_system_admin!

      # GET /api/v1/admin/whatsapp_groups
      # Todos os grupos do número, mesmo os que ainda não tiveram mensagem.
      def index
        names = evolution_group_names
        shares = ActsAsTenant.without_tenant do
          WhatsappGroup.visible.where(shared_by_account_id: source.id).includes(:account).index_by(&:group_jid)
        end
        own = source.whatsapp_groups.where(shared_by_account_id: nil).index_by(&:group_jid)

        groups = (names.to_h.keys | shares.keys | own.keys).map do |jid|
          share = shares[jid]
          {
            group_jid:    jid,
            name:         names.to_h[jid].presence || share&.name || own[jid]&.display_name || jid.split('@').first,
            account_id:   share&.account_id,
            account_name: share && (share.account.name.presence || share.account.company&.name)
          }
        end

        render json: { groups: groups.sort_by { |g| g[:name].to_s.downcase }, complete: !names.nil? }
      end

      # PUT /api/v1/admin/whatsapp_groups/assign
      # Body: { group_jid:, account_id: (vazio = tirar o acesso), name: }
      def assign
        jid = params[:group_jid].to_s
        return render json: { error: 'Grupo inválido' }, status: :unprocessable_entity unless jid.end_with?('@g.us')

        target = nil
        if params[:account_id].present?
          target = Account.find_by(id: params[:account_id])
          return render json: { error: 'Conta não encontrada' }, status: :not_found unless target
          if target.id == source.id
            return render json: { error: 'Escolha a conta de uma cliente' }, status: :unprocessable_entity
          end
        end

        ActsAsTenant.without_tenant do
          WhatsappGroup.transaction do
            WhatsappGroup.visible.where(shared_by_account_id: source.id, group_jid: jid)
                         .where.not(account_id: target&.id)
                         .find_each { |g| g.update!(revoked_at: Time.current, monitored: false) }
            share_with(target, jid) if target
          end
        end

        render json: { success: true }
      end

      private

      def authenticate_system_admin!
        render json: { error: 'Acesso negado' }, status: :forbidden unless current_user&.admin?
      end

      def source
        Current.account
      end

      def share_with(target, jid)
        group = WhatsappGroup.find_or_initialize_by(account_id: target.id, group_jid: jid)
        # A cliente já está no grupo com o número dela: não mexe no registro próprio.
        if group.persisted? && group.shared_by_account_id != source.id
          group.errors.add(:base, 'Essa conta já acompanha esse grupo com o próprio número')
          raise ActiveRecord::RecordInvalid, group
        end

        group.update!(shared_by_account_id: source.id, revoked_at: nil, monitored: true,
                      name: params[:name].presence || group.name)
      end

      # @return [Hash, nil] jid => nome; nil se a Evolution não respondeu
      def evolution_group_names
        Rails.cache.fetch("wa:admin_groups:#{source.id}", expires_in: 10.minutes, skip_nil: true) do
          result = WhatsApp::EvolutionApiClient.fetch_groups(account: source, timeout: 75)
          result[:success] ? result[:response].to_h { |g| [g[:jid], g[:name]] } : nil
        end
      end
    end
  end
end
