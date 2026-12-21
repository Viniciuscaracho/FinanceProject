# frozen_string_literal: true

class AddMentionedProductIdsToWhatsappGroupSummaries < ActiveRecord::Migration[7.0]
  def change
    add_column :whatsapp_group_summaries, :mentioned_product_ids, :bigint, array: true, default: [], null: false
  end
end
