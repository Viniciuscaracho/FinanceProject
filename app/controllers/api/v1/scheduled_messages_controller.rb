# frozen_string_literal: true

module Api
  module V1
    # Mensagens programadas pela vendedora.
    class ScheduledMessagesController < ApplicationController
      include ImageUpload

      before_action :set_scheduled_message, only: %i[update destroy]

      # GET /api/v1/scheduled_messages
      def index
        render json: scope.with_attached_image.order(active: :desc, next_run_at: :asc).map { |m| scheduled_json(m) }
      end

      # POST /api/v1/scheduled_messages
      def create
        save(ScheduledMessage.new(account: Current.account), :created)
      end

      # PATCH /api/v1/scheduled_messages/:id
      def update
        save(@scheduled_message, :ok)
      end

      # DELETE /api/v1/scheduled_messages/:id
      def destroy
        @scheduled_message.destroy!
        head :no_content
      end

      private

      def scope
        ScheduledMessage.where(account_id: Current.account.id)
      end

      def set_scheduled_message
        @scheduled_message = scope.find(params[:id])
      end

      def save(message, status)
        file = params[:image]
        error = image_error(file) if file.present?
        return render json: { error: error }, status: :unprocessable_entity if error

        message.assign_attributes params.permit(:title, :body, :frequency, :next_run_at, :active, conversation_ids: [])
        if save_with_image(message, file)
          render json: scheduled_json(message.reload), status: status
        else
          render json: { error: message.errors.full_messages.to_sentence }, status: :unprocessable_entity
        end
      end

      def scheduled_json(message)
        message.as_json(only: %i[id title body frequency next_run_at active conversation_ids
                                 last_run_at last_sent_count last_failed_count last_error])
               .merge('image_url' => (rails_blob_path(message.image, only_path: true) if message.image.attached?))
      end
    end
  end
end
