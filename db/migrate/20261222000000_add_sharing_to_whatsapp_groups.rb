# frozen_string_literal: true

# Grupo liberado pelo admin pra conta de uma cliente: o registro é da cliente,
# mas quem está no grupo (e recebe o webhook) é o número da conta de origem.
class AddSharingToWhatsappGroups < ActiveRecord::Migration[7.0]
  def change
    add_column :whatsapp_groups, :shared_by_account_id, :bigint
    add_column :whatsapp_groups, :revoked_at, :datetime
    add_index :whatsapp_groups, %i[shared_by_account_id group_jid],
              unique: true,
              where: 'shared_by_account_id IS NOT NULL AND revoked_at IS NULL',
              name: 'index_whatsapp_groups_one_active_share'
  end
end
