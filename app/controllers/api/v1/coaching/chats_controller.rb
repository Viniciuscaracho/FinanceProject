# frozen_string_literal: true

module Api
  module V1
    module Coaching
      class ChatsController < ApplicationController
        before_action :set_contact

        def create
          message = params[:message].to_s.strip
          history = params[:history] || []

          return render json: { error: 'Mensagem vazia' }, status: :unprocessable_entity if message.blank?

          result = ::Coaching::ChatService.new(@contact, message: message, history: history).call

          if result
            render json: { response: result }
          else
            render json: { error: 'Erro ao processar mensagem' }, status: :service_unavailable
          end
        end

        private

        def set_contact
          @contact = Current.account.contacts.find(params[:contact_id])
        rescue ActiveRecord::RecordNotFound
          render json: { error: 'Contato não encontrado' }, status: :not_found
        end
      end
    end
  end
end
