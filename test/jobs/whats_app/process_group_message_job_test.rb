# frozen_string_literal: true

require 'test_helper'

module WhatsApp
  class ProcessGroupMessageJobTest < ActiveSupport::TestCase
    include ActiveJob::TestHelper

    GROUP_JID = '1203630@g.us'

    setup do
      _, @account = register_user
    end

    test 'new group is discovered but not monitored by default, and no message is stored' do
      assert_difference('WhatsappGroup.count', 1) do
        assert_no_difference('WhatsappGroupMessage.count') do
          perform_job(key: base_key)
        end
      end

      group = WhatsappGroup.last
      assert_equal GROUP_JID, group.group_jid
      assert_equal false, group.monitored
    end

    test 'asks for the group name only when the group is first discovered' do
      assert_enqueued_jobs(1, only: WhatsApp::FetchGroupNameJob) do
        perform_job(key: base_key)
        perform_job(key: base_key.merge('id' => 'outra'))
      end
    end

    test 'text message is stored once the group is monitored' do
      monitor_group!

      assert_difference('WhatsappGroupMessage.count', 1) do
        perform_job(key: base_key, message: { 'conversation' => 'Tem o vestido azul no P?' }, push_name: 'Maria Cliente')
      end

      msg = WhatsappGroupMessage.last
      assert_equal 'text', msg.message_type
      assert_equal 'Tem o vestido azul no P?', msg.body
      assert_equal 'Maria Cliente', msg.sender_push_name
      assert_not_nil msg.contact
      assert_equal 'Maria Cliente', msg.contact.name
    end

    test 'tags the message with the matching catalog product' do
      monitor_group!
      product = create_product(@account, name: 'Colageno', keywords: %w[colageno cola])

      perform_job(key: base_key, message: { 'conversation' => 'Vocês tem Colageno?' })

      assert_equal product, WhatsappGroupMessage.last.product
    end

    test 'leaves product blank when nothing in the catalog matches' do
      monitor_group!
      create_product(@account, name: 'Colageno', keywords: %w[colageno cola])

      perform_job(key: base_key, message: { 'conversation' => 'Qual o horário de vocês?' })

      assert_nil WhatsappGroupMessage.last.product
    end

    test 'reuses an existing contact matched by phone suffix instead of duplicating it' do
      monitor_group!
      existing = create_contact(@account, name: 'Maria Já Cadastrada', cell_phone: '5511999990000')

      assert_difference('WhatsappGroupMessage.count', 1) do
        assert_no_difference('Contact.count') do
          perform_job(key: base_key, message: { 'conversation' => 'oi' })
        end
      end

      assert_equal existing, WhatsappGroupMessage.last.contact
    end

    test 'messages from the connected number (from_me) are stored without creating a contact' do
      monitor_group!

      assert_difference('WhatsappGroupMessage.count', 1) do
        assert_no_difference('Contact.count') do
          perform_job(key: base_key(from_me: true), message: { 'conversation' => 'Chegou vestido novo, confiram!' })
        end
      end

      msg = WhatsappGroupMessage.last
      assert msg.from_me
      assert_nil msg.contact
    end

    test 'duplicate wamid is processed only once' do
      monitor_group!
      key = base_key

      assert_difference('WhatsappGroupMessage.count', 1) do
        perform_job(key: key, message: { 'conversation' => 'oi' })
        perform_job(key: key, message: { 'conversation' => 'oi' })
      end
    end

    test 'audio message is downloaded and transcribed via Whisper' do
      monitor_group!
      WhatsApp::EvolutionApiClient.stubs(:download_media).returns(
        { base64: Base64.strict_encode64('fake'), mimetype: 'audio/ogg', filename: 'ptt.ogg' }
      )
      Coaching::TranscribeAudioService.any_instance.stubs(:call).returns('Quero duas unidades')

      perform_job(key: base_key, message: { 'audioMessage' => { 'url' => 'fake' } })

      msg = WhatsappGroupMessage.last
      assert_equal 'audio', msg.message_type
      assert_equal 'Quero duas unidades', msg.body
    end

    test 'audio is not downloaded/transcribed when the account has no AI credits left' do
      monitor_group!
      Coaching::CreditsService.any_instance.stubs(:enough?).returns(false)
      WhatsApp::EvolutionApiClient.expects(:download_media).never

      perform_job(key: base_key, message: { 'audioMessage' => { 'url' => 'fake' } })

      msg = WhatsappGroupMessage.last
      assert_equal 'audio', msg.message_type
      assert_nil msg.body
    end

    test 'image message stores the caption and is checked for a payment receipt' do
      monitor_group!
      WhatsApp::EvolutionApiClient.stubs(:download_media).returns(
        { base64: Base64.strict_encode64('fake'), mimetype: 'image/jpeg', filename: 'foto.jpg' }
      )
      Coaching::AnthropicClient.any_instance.stubs(:chat).returns({ is_receipt: false, amount_cents: nil }.to_json)

      perform_job(key: base_key, message: { 'imageMessage' => { 'caption' => 'Esse aqui ainda tem estoque?' } })

      msg = WhatsappGroupMessage.last
      assert_equal 'image', msg.message_type
      assert_equal 'Esse aqui ainda tem estoque?', msg.body
      assert_not msg.is_potential_receipt
      assert_not msg.media.attached?
    end

    test 'flags the message as a potential receipt and attaches the image when the AI recognizes it' do
      monitor_group!
      WhatsApp::EvolutionApiClient.stubs(:download_media).returns(
        { base64: Base64.strict_encode64('fake-receipt'), mimetype: 'image/jpeg', filename: 'comprovante.jpg' }
      )
      Coaching::AnthropicClient.any_instance.stubs(:chat).returns({ is_receipt: true, amount_cents: 29999 }.to_json)

      perform_job(key: base_key, message: { 'imageMessage' => {} })

      msg = WhatsappGroupMessage.last
      assert msg.is_potential_receipt
      assert_equal 29999, msg.detected_amount_cents
      assert msg.media.attached?
      assert_not msg.sale_confirmed?
    end

    test 'does not analyze the image when the account has no AI credits left' do
      monitor_group!
      Coaching::CreditsService.any_instance.stubs(:enough?).returns(false)
      WhatsApp::EvolutionApiClient.expects(:download_media).never

      perform_job(key: base_key, message: { 'imageMessage' => { 'caption' => 'foto' } })

      msg = WhatsappGroupMessage.last
      assert_equal 'image', msg.message_type
      assert_not msg.is_potential_receipt
    end

    test 'unsupported message types are stored as other without raising' do
      monitor_group!

      perform_job(key: base_key, message: { 'stickerMessage' => { 'url' => 'fake' } })

      msg = WhatsappGroupMessage.last
      assert_equal 'other', msg.message_type
      assert_nil msg.body
    end

    test 'unknown account id does not raise' do
      assert_nothing_raised do
        WhatsApp::ProcessGroupMessageJob.perform_now(
          account_id: -1, group_jid: GROUP_JID, message_key: base_key, message_body: { 'conversation' => 'oi' }
        )
      end
    end

    private

    def monitor_group!
      WhatsappGroup.create!(account: @account, group_jid: GROUP_JID, monitored: true)
    end

    def base_key(from_me: false)
      {
        'remoteJid'   => GROUP_JID,
        'fromMe'      => from_me,
        'id'          => "MSG-#{SecureRandom.hex(4)}",
        'participant' => '5511999990000@s.whatsapp.net'
      }
    end

    def perform_job(key:, message: {}, push_name: nil)
      WhatsApp::ProcessGroupMessageJob.perform_now(
        account_id:   @account.id,
        group_jid:    GROUP_JID,
        message_key:  key,
        message_body: message,
        push_name:    push_name
      )
    end
  end
end
