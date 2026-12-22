# frozen_string_literal: true

module Api
  module V1
    # Só o dono do sistema liga um número oficial a uma conta: pela conta, um
    # cliente poderia se apropriar do número de outro.
    class AdminWhatsappNumbersController < ApplicationController
      before_action :authenticate_system_admin!
      before_action :set_number, only: %i[update destroy]

      # GET /api/v1/admin/whatsapp_numbers
      def index
        numbers = WhatsappNumber.includes(account: :company).order(:account_id, :id)
        render json: { numbers: numbers.map { |n| number_json(n) } }
      end

      # POST /api/v1/admin/whatsapp_numbers
      # Body: { account_id:, phone_number_id:, access_token: (opcional) }
      def create
        account = Account.find_by(id: params[:account_id])
        return error('Conta não encontrada', :not_found) unless account
        return if token_unstorable?

        number = WhatsappNumber.new(account: account, purpose: 'private', provider: 'cloud',
                                    external_id: params[:phone_number_id].to_s.strip,
                                    access_token: params[:access_token].to_s.strip.presence)
        return error(number.errors.full_messages.to_sentence) unless number.valid?

        number.display_phone = WhatsApp::CloudApiClient.display_phone(
          phone_number_id: number.external_id, access_token: number.token
        )
        return error('A Meta não reconheceu esse ID com o token usado') unless number.display_phone

        WhatsappNumber.transaction do
          number.save!
          enable_sales_assistant(account)
        end
        render json: number_json(number), status: :created
      end

      # PATCH /api/v1/admin/whatsapp_numbers/:id
      # Body: { active: } e/ou { access_token: }
      def update
        return error('Só números oficiais são editados aqui') unless @number.cloud?
        return if token_unstorable?

        @number.active = ActiveModel::Type::Boolean.new.cast(params[:active]) if params.key?(:active)
        if (token = params[:access_token].to_s.strip.presence)
          unless WhatsApp::CloudApiClient.display_phone(phone_number_id: @number.external_id, access_token: token)
            return error('A Meta não aceitou esse token para o número')
          end
          @number.access_token = token
        end
        @number.save!
        render json: number_json(@number)
      end

      # DELETE /api/v1/admin/whatsapp_numbers/:id — só enquanto não tem conversa.
      def destroy
        return error('Só números oficiais são editados aqui') unless @number.cloud?

        has_history = ActsAsTenant.without_tenant { @number.whatsapp_conversations.exists? }
        return error('Esse número já tem conversas. Desative em vez de remover.') if has_history

        ActsAsTenant.without_tenant { @number.destroy! }
        render json: { success: true }
      end

      private

      def authenticate_system_admin!
        render json: { error: 'Acesso negado' }, status: :forbidden unless current_user&.admin?
      end

      def set_number
        @number = WhatsappNumber.find_by(id: params[:id])
        error('Número não encontrado', :not_found) unless @number
      end

      def error(message, status = :unprocessable_entity)
        render json: { error: message }, status: status
      end

      def token_unstorable?
        return false if params[:access_token].blank? || Rails.application.config.active_record.encryption.primary_key.present?

        error('Criptografia não configurada no servidor: o token não pode ser gravado')
        true
      end

      def enable_sales_assistant(account)
        ActsAsTenant.with_tenant(account) do
          config = account.whatsapp_config || account.build_whatsapp_config
          config.update!(sales_assistant_enabled: true)
        end
      end

      # O token nunca volta pra tela.
      def number_json(number)
        {
          id:              number.id,
          account_id:      number.account_id,
          account_name:    number.account.name.presence || number.account.company&.name,
          purpose:         number.purpose,
          provider:        number.provider,
          phone_number_id: number.external_id,
          display_phone:   number.display_phone,
          active:          number.active,
          own_token:       number.read_attribute_before_type_cast(:access_token).present?
        }
      end
    end
  end
end
