# frozen_string_literal: true

# Imagem enviada por multipart nas respostas prontas e nas mensagens programadas.
module ImageUpload
  extend ActiveSupport::Concern

  private

  # O tipo é lido do conteúdo, não do que o navegador declarou.
  def image_error(file)
    return 'Imagem inválida' unless file.respond_to?(:tempfile)
    return 'A imagem passa de 5 MB' if file.size > QuickReply::MAX_IMAGE_SIZE

    @image_type = Marcel::MimeType.for(file.tempfile)
    'Envie uma imagem JPG, PNG ou WebP' unless QuickReply::IMAGE_TYPES.include?(@image_type)
  end

  # Grava o registro trocando ou removendo a imagem conforme o formulário.
  def save_with_image(record, file)
    remove = ActiveModel::Type::Boolean.new.cast(params[:remove_image])

    saved = record.class.transaction do
      record.image.detach if remove && file.blank? && record.image.attached?
      if file.present?
        file.tempfile.rewind
        record.image.attach(io: file.tempfile, filename: file.original_filename,
                            content_type: @image_type, identify: false)
      end
      record.save or raise ActiveRecord::Rollback
      true
    end

    record.image.attachment&.update_column(:account_id, record.account_id) if saved
    saved
  end
end
