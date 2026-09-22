# frozen_string_literal: true

module Api
  module V1
    module Coaching
      # Todas as operações pessoais do usuário autenticado.
      # Resolve o contato "self" sem expor contact_id no frontend:
      #   1. Contato cujo email bate com o usuário logado
      #   2. ENV['PERSONAL_CONTACT_ID'] como fallback
      class MeController < ApplicationController
        before_action :resolve_self_contact

        # GET /api/v1/coaching/me/timeline_events
        def timeline_events
          events = TimelineEvent
            .for_contact(@contact.id)
            .where(account: Current.account)
            .recent
            .limit(50)

          render json: { events: events.map { |e| event_json(e) } }
        end

        # POST /api/v1/coaching/me/timeline_events
        def create_timeline_event
          structured = ::Coaching::StructureNoteService.new(params[:raw_input]).call

          event = TimelineEvent.new(
            account:        Current.account,
            contact:        @contact,
            account_user:   current_account_user,
            raw_input:      params[:raw_input],
            source:         params[:source].presence_in(%w[manual whisper]) || 'manual',
            sono:           structured[:sono],
            carga:          structured[:carga],
            observacao:     structured[:observacao],
            proxima_acao:   structured[:proxima_acao],
            extras:         build_extras(structured)
          )

          if event.save
            render json: { event: event_json(event) }, status: :created
          else
            render json: { errors: event.errors.full_messages }, status: :unprocessable_entity
          end
        end

        # PATCH /api/v1/coaching/me/timeline_events/:id
        def update_timeline_event
          event = TimelineEvent
            .for_contact(@contact.id)
            .where(account: Current.account)
            .find(params[:id])

          structured = ::Coaching::StructureNoteService.new(params[:raw_input]).call
          if event.update(
            raw_input:    params[:raw_input],
            sono:         structured[:sono],
            carga:        structured[:carga],
            observacao:   structured[:observacao],
            proxima_acao: structured[:proxima_acao],
            extras:       build_extras(structured)
          )
            render json: { event: event_json(event) }
          else
            render json: { errors: event.errors.full_messages }, status: :unprocessable_entity
          end
        rescue ActiveRecord::RecordNotFound
          render json: { error: 'Registro não encontrado' }, status: :not_found
        end

        # DELETE /api/v1/coaching/me/timeline_events/:id
        def destroy_timeline_event
          event = TimelineEvent
            .for_contact(@contact.id)
            .where(account: Current.account)
            .find(params[:id])
          event.destroy!
          head :no_content
        rescue ActiveRecord::RecordNotFound
          render json: { error: 'Registro não encontrado' }, status: :not_found
        end

        # POST /api/v1/coaching/me/audio_notes
        def audio_note
          audio = params[:audio]
          return render json: { error: 'Áudio não enviado' }, status: :unprocessable_entity if audio.blank?

          text = ::Coaching::TranscribeAudioService.new(audio).call
          return render json: { error: 'Erro ao transcrever' }, status: :service_unavailable if text.nil?

          structured = ::Coaching::StructureNoteService.new(text).call
          event = TimelineEvent.create!(
            account:      Current.account,
            contact:      @contact,
            account_user: current_account_user,
            raw_input:    text,
            source:       'whisper',
            sono:         structured[:sono],
            carga:        structured[:carga],
            observacao:   structured[:observacao],
            proxima_acao: structured[:proxima_acao],
            extras:       build_extras(structured)
          )
          render json: { event: event_json(event) }, status: :created
        end

        # POST /api/v1/coaching/me/chat
        def chat
          message = params[:message].to_s.strip
          history = params[:history] || []
          return render json: { error: 'Mensagem vazia' }, status: :unprocessable_entity if message.blank?

          result = ::Coaching::ChatService.new(@contact, message: message, history: history).call
          result ? render(json: { response: result }) : render(json: { error: 'Erro ao processar' }, status: :service_unavailable)
        end

        # POST /api/v1/coaching/me/transcriptions
        def transcription
          audio = params[:audio]
          return render json: { error: 'Áudio não enviado' }, status: :unprocessable_entity if audio.blank?

          text = ::Coaching::TranscribeAudioService.new(audio).call
          text ? render(json: { text: text }) : render(json: { error: 'Erro ao transcrever' }, status: :service_unavailable)
        end

        # GET /api/v1/coaching/me/profile
        def profile
          p = @contact.coaching_profile
          render json: { profile: profile_json(p) }
        end

        # PATCH /api/v1/coaching/me/profile
        def update_profile
          p = @contact.coaching_profile || @contact.build_coaching_profile
          if p.update(profile_params)
            render json: { profile: profile_json(p) }
          else
            render json: { errors: p.errors.full_messages }, status: :unprocessable_entity
          end
        end

        private

        def resolve_self_contact
          @contact = Current.account.contacts.find_by(email: @current_user.email)
          @contact ||= Current.account.contacts.find_by(id: ENV['PERSONAL_CONTACT_ID'])
          @contact ||= Current.account.contacts.first
          render json: { error: 'Perfil pessoal não encontrado' }, status: :not_found if @contact.nil?
        end

        def current_account_user
          AccountUser.find_by(account: Current.account, user: @current_user)
        end

        def profile_params
          params.permit(:goal, :limitations, :next_reassessment_at)
        end

        def build_extras(parsed)
          h = { modalidade: parsed[:modalidade], divisao_treino: parsed[:divisao_treino],
                exercicios: parsed[:exercicios], volume: parsed[:volume], metodo: parsed[:metodo] }.compact
          h.empty? ? nil : h
        end

        def event_json(event)
          { id: event.id, raw_input: event.raw_input, source: event.source,
            sono: event.sono, carga: event.carga, observacao: event.observacao,
            proxima_acao: event.proxima_acao, extras: event.extras, created_at: event.created_at.iso8601 }
        end

        def profile_json(p)
          return nil if p.nil?
          { goal: p.goal, limitations: p.limitations, next_reassessment_at: p.next_reassessment_at }
        end
      end
    end
  end
end
