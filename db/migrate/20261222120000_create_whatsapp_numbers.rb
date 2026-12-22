# frozen_string_literal: true

# Cada número de WhatsApp passa a ser um registro da conta, com função própria;
# a conversa privada aponta pro número que a recebeu.
class CreateWhatsappNumbers < ActiveRecord::Migration[7.0]
  def up
    create_table :whatsapp_numbers do |t|
      t.references :account, null: false, foreign_key: true
      t.string :purpose, null: false
      t.string :provider, null: false
      t.string :external_id, null: false
      t.string :display_phone
      t.text :access_token
      t.boolean :active, null: false, default: true
      t.timestamps
    end
    add_index :whatsapp_numbers, %i[provider external_id], unique: true

    add_reference :whatsapp_conversations, :whatsapp_number, foreign_key: true
    remove_index :whatsapp_conversations, %i[account_id phone]
    add_index :whatsapp_conversations, %i[account_id phone], unique: true,
              where: 'whatsapp_number_id IS NULL', name: 'index_wa_conversations_phone_without_number'
    add_index :whatsapp_conversations, %i[account_id whatsapp_number_id phone], unique: true,
              where: 'whatsapp_number_id IS NOT NULL', name: 'index_wa_conversations_phone_per_number'

    execute <<~SQL
      INSERT INTO whatsapp_numbers (account_id, purpose, provider, external_id, created_at, updated_at)
      SELECT account_id, 'private', 'cloud', cloud_phone_number_id, NOW(), NOW()
      FROM whatsapp_configs WHERE COALESCE(cloud_phone_number_id, '') <> ''
    SQL
    execute <<~SQL
      INSERT INTO whatsapp_numbers (account_id, purpose, provider, external_id, display_phone, created_at, updated_at)
      SELECT account_id, 'groups', 'evolution', evolution_instance_name, connected_phone, NOW(), NOW()
      FROM whatsapp_configs
      WHERE instance_status = 'open' AND COALESCE(evolution_instance_name, '') NOT IN ('', 'default')
    SQL
    execute <<~SQL
      UPDATE whatsapp_conversations c SET whatsapp_number_id = n.id
      FROM whatsapp_numbers n
      WHERE n.account_id = c.account_id AND n.provider = 'cloud'
        AND EXISTS (SELECT 1 FROM whatsapp_conversation_messages m
                    WHERE m.whatsapp_conversation_id = c.id AND m.raw -> 'key' ->> 'channel' = 'cloud')
    SQL
  end

  def down
    remove_index :whatsapp_conversations, name: 'index_wa_conversations_phone_without_number'
    remove_index :whatsapp_conversations, name: 'index_wa_conversations_phone_per_number'
    remove_reference :whatsapp_conversations, :whatsapp_number, foreign_key: true
    add_index :whatsapp_conversations, %i[account_id phone], unique: true
    drop_table :whatsapp_numbers
  end
end
