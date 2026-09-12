# frozen_string_literal: true

module Api
  module V1
    module Coaching
      # Transcreve áudio sem salvar na timeline — usado pelo chat de voz.
      class TranscriptionsController < ApplicationController
        before_action :set_contact

        def create
          audio = params[:audio]
          return render json: { error: 'Áudio não enviado' }, status: :unprocessable_entity if audio.blank?

          text = ::Coaching::TranscribeAudioService.new(audio).call

          if text
            render json: { text: text }
          else
            render json: { error: 'Erro ao transcrever áudio' }, status: :service_unavailable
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
