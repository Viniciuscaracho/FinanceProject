# frozen_string_literal: true

module WhatsApp
  # Dá nome a um grupo recém-descoberto: o evento de mensagem não traz o
  # "subject". Só preenche nome vazio — nunca sobrescreve o que já existe.
  class FetchGroupNameJob < ApplicationJob
    queue_as :default

    # @return [Boolean] true se o grupo ganhou nome
    def perform(group_id)
      group = ActsAsTenant.without_tenant { WhatsappGroup.find_by(id: group_id) }
      return false if group.nil? || group.name.present?

      name = WhatsApp::EvolutionApiClient.fetch_group_name(account: group.source_account, group_jid: group.group_jid)
      return false unless name

      group.update_columns(name: name)
      true
    end
  end
end
