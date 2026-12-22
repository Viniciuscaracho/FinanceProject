# frozen_string_literal: true

module Api
  module V1
    # Cadastro dos criativos. Recebe multipart, por causa da imagem.
    class CreativesController < ApplicationController
      include ImageUpload

      before_action :set_creative, only: %i[update destroy]

      # GET /api/v1/creatives
      def index
        creatives = Current.account.creatives.with_attached_image.order(:title)
        render json: creatives.map { |c| creative_json(c) }
      end

      # POST /api/v1/creatives
      def create
        save(Current.account.creatives.build, :created)
      end

      # PATCH /api/v1/creatives/:id
      def update
        save(@creative, :ok)
      end

      # DELETE /api/v1/creatives/:id
      def destroy
        @creative.destroy!
        head :no_content
      end

      # PATCH /api/v1/creatives/bulk
      def bulk_update
        changes = params.permit(:description, :active)
        return render json: { error: 'Nada para alterar' }, status: :unprocessable_entity if changes.empty?

        Creative.transaction { selected.each { |creative| creative.update!(changes) } }
        head :no_content
      rescue ActiveRecord::RecordInvalid => e
        render json: { error: e.record.errors.full_messages.to_sentence }, status: :unprocessable_entity
      end

      # DELETE /api/v1/creatives/bulk
      def bulk_destroy
        Creative.transaction { selected.each(&:destroy!) }
        head :no_content
      end

      private

      # Só os da própria conta; ids de outras são ignorados.
      def selected
        Current.account.creatives.where(id: params[:ids]).to_a
      end

      def set_creative
        @creative = Current.account.creatives.find(params[:id])
      end

      def save(creative, status)
        file = params[:image]
        error = image_error(file) if file.present?
        return render json: { error: error }, status: :unprocessable_entity if error

        creative.assign_attributes(params.permit(:title, :description, :active))
        unless save_with_image(creative, file)
          return render json: { error: creative.errors.full_messages.to_sentence }, status: :unprocessable_entity
        end

        render json: creative_json(creative.reload), status: status
      end

      def creative_json(creative)
        {
          id:          creative.id,
          title:       creative.title,
          description: creative.description,
          active:      creative.active,
          image_url:   (rails_blob_path(creative.image, only_path: true) if creative.image.attached?)
        }
      end
    end
  end
end
