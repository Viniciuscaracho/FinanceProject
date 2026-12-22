# frozen_string_literal: true

# Liga o envio automático das respostas prontas; cada vendedora decide.
class AddAutoQuickReplyToWhatsappConfigs < ActiveRecord::Migration[7.0]
  def change
    add_column :whatsapp_configs, :auto_quick_reply, :boolean, null: false, default: false
  end
end
