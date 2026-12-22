# frozen_string_literal: true

class AddSalesAssistantEnabledToWhatsappConfigs < ActiveRecord::Migration[7.0]
  def change
    add_column :whatsapp_configs, :sales_assistant_enabled, :boolean, null: false, default: false
  end
end
