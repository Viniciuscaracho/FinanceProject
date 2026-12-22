# frozen_string_literal: true

module Api
  module V1
    # Cadastro das respostas prontas. Recebe multipart, por causa da imagem.
    class QuickRepliesController < ApplicationController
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
        remove = ActiveModel::Type::Boolean.new.cast(params[:remove_image])

        saved = QuickReply.transaction do
          reply.image.detach if remove && file.blank? && reply.image.attached?
          if file.present?
            file.tempfile.rewind
            reply.image.attach(io: file.tempfile, filename: file.original_filename,
                               content_type: @image_type, identify: false)
          end
          reply.save or raise ActiveRecord::Rollback
          true
        end

        unless saved
          return render json: { error: reply.errors.full_messages.to_sentence }, status: :unprocessable_entity
        end

        reply.image.attachment&.update_column(:account_id, reply.account_id)
        render json: quick_reply_json(reply.reload), status: status
      end

      # O tipo é lido do conteúdo, não do que o navegador declarou.
      def image_error(file)
        return 'Imagem inválida' unless file.respond_to?(:tempfile)
        return 'A imagem passa de 5 MB' if file.size > QuickReply::MAX_IMAGE_SIZE

        @image_type = Marcel::MimeType.for(file.tempfile)
        'Envie uma imagem JPG, PNG ou WebP' unless QuickReply::IMAGE_TYPES.include?(@image_type)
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
