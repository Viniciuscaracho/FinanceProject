# frozen_string_literal: true

namespace :whatsapp do
  # Só o administrador da plataforma vincula um número oficial a uma conta:
  # pela API, um cliente poderia se apropriar do número de outro.
  desc 'bin/rails "whatsapp:set_number[ACCOUNT_ID,PHONE_NUMBER_ID,TELEFONE]"'
  task :set_number, %i[account_id phone_number_id display_phone] => :environment do |_, args|
    account = Account.find(args.fetch(:account_id))
    ActsAsTenant.with_tenant(account) do
      config = account.whatsapp_config || account.build_whatsapp_config
      config.update!(sales_assistant_enabled: true)

      # find_or_initialize pela chave global: número já usado por outra conta é recusado.
      number = WhatsappNumber.find_or_initialize_by(provider: 'cloud', external_id: args.fetch(:phone_number_id))
      abort "Número já vinculado à conta ##{number.account_id}" if number.persisted? && number.account_id != account.id

      number.update!(account: account, purpose: 'private', active: true,
                     display_phone: args[:display_phone] || number.display_phone)
    end
    puts "Conta ##{account.id} atende no número #{args[:phone_number_id]}"
  end
end
