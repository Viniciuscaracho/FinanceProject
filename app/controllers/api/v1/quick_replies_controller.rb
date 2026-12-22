# frozen_string_literal: true

module Api
  module V1
    # Cadastro das respostas prontas. Recebe multipart, por causa da imagem.
    class QuickRepliesController < ApplicationController
      include ImageUpload

      before_action :set_quick_reply, only: %i[update destroy]

      # GET /api/v1/quick_replies
      def index
        replies = Current.account.quick_replies.with_attached_image.order(:title)
        render json: replies.map { |r| quick_reply_json(r) }
      end

      # POST /api/v1/quick_replies
      def create
        save(Current.account.quick_replies.build, :created)
      end

      # PATCH /api/v1/quick_replies/:id
      def update
        save(@quick_reply, :ok)
      end

      # DELETE /api/v1/quick_replies/:id
      def destroy
        @quick_reply.destroy!
        head :no_content
      end

      private

      def set_quick_reply
        @quick_reply = Current.account.quick_replies.find(params[:id])
      end

      def save(reply, status)
        file = params[:image]
        error = image_error(file) if file.present?
        return render json: { error: error }, status: :unprocessable_entity if error

        reply.assign_attributes(quick_reply_params)
        unless save_with_image(reply, file)
          return render json: { error: reply.errors.full_messages.to_sentence }, status: :unprocessable_entity
        end

        render json: quick_reply_json(reply.reload), status: status
      end

      def quick_reply_params
        params.permit(:title, :body, :show_in_store, keywords: [])
      end

      def quick_reply_json(reply)
        {
          id:            reply.id,
          title:         reply.title,
          body:          reply.body,
          keywords:      reply.keywords,
          show_in_store: reply.show_in_store,
          image_url:     (rails_blob_path(reply.image, only_path: true) if reply.image.attached?)
        }
      end
    end
  end
end
