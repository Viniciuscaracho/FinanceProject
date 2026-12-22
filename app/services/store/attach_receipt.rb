# frozen_string_literal: true

module Store
  # Guarda o comprovante enviado pela cliente. O tipo é lido do conteúdo do
  # arquivo, não do que o navegador declarou.
  class AttachReceipt
    MAX_SIZE = 5.megabytes
    TYPES = %w[image/jpeg image/png image/webp image/heic application/pdf].freeze

    # @return [String, nil] mensagem de erro
    def self.call(order:, file:)
      return 'Envie o arquivo do comprovante' unless file.respond_to?(:tempfile)
      return 'Este pedido não aceita mais comprovante' unless order.open?
      return 'O arquivo passa de 5 MB' if file.size > MAX_SIZE

      type = Marcel::MimeType.for(file.tempfile)
      return 'Envie uma foto ou PDF do comprovante' unless TYPES.include?(type)

      file.tempfile.rewind
      order.receipt.attach(io: file.tempfile, filename: "comprovante-#{order.code}.#{type.split('/').last}",
                           content_type: type, identify: false)
      order.receipt.attachment&.update_column(:account_id, order.account_id)
      order.update!(status: 'receipt_sent', receipt_sent_at: Time.current)
      nil
    end
  end
end
