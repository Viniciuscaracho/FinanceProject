# frozen_string_literal: true

# == Schema Information
#
# Table name: whatsapp_numbers
#
#  id            :bigint           not null, primary key
#  access_token  :text
#  active        :boolean          default(TRUE), not null
#  display_phone :string
#  provider      :string           not null
#  purpose       :string           not null
#  created_at    :datetime         not null
#  updated_at    :datetime         not null
#  account_id    :bigint           not null
#  external_id   :string           not null
#
# Indexes
#
#  index_whatsapp_numbers_on_account_id                (account_id)
#  index_whatsapp_numbers_on_provider_and_external_id  (provider,external_id) UNIQUE
#
# Foreign Keys
#
#  fk_rails_...  (account_id => accounts.id)
#
require 'test_helper'

class WhatsappNumberTest < ActiveSupport::TestCase
  setup do
    _, @account = register_user
    _, @other = register_user
  end

  def number(account, id)
    WhatsappNumber.create!(account: account, purpose: 'private', provider: 'cloud', external_id: id)
  end

  test 'the same number cannot belong to two accounts' do
    number(@account, '111')
    assert_raises(ActiveRecord::RecordInvalid) { number(@other, '111') }
  end

  test 'the same customer has one conversation per company number' do
    [number(@account, '111'), number(@account, '222')].each do |n|
      WhatsApp::ProcessPrivateMessageJob.perform_now(
        account_id: @account.id, whatsapp_number_id: n.id, from: '5511999990000',
        message_key: { 'id' => SecureRandom.hex, 'channel' => 'cloud' }, message_body: { 'conversation' => 'oi' }
      )
    end
    assert_equal 0, WhatsappConversation.where(account: @account).count, 'sem atendente ligado nada é gravado'

    @account.create_whatsapp_config!(sales_assistant_enabled: true)
    WhatsappNumber.where(account: @account).find_each do |n|
      WhatsApp::ProcessPrivateMessageJob.perform_now(
        account_id: @account.id, whatsapp_number_id: n.id, from: '5511999990000',
        message_key: { 'id' => SecureRandom.hex, 'channel' => 'cloud' }, message_body: { 'conversation' => 'oi' }
      )
    end
    assert_equal 2, ActsAsTenant.without_tenant { WhatsappConversation.where(account: @account).count }
  end
end
