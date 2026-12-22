# frozen_string_literal: true

require 'test_helper'

module WhatsApp
  class ProcessPrivateMessageJobTest < ActiveSupport::TestCase
    PHONE = '5511999990000'

    setup do
      _, @account = register_user
    end

    test 'does nothing when the sales assistant is not enabled for the account' do
      @account.create_whatsapp_config!(sales_assistant_enabled: false)

      assert_no_difference(['WhatsappConversation.count', 'WhatsappConversationMessage.count']) do
        perform_job(message: { 'conversation' => 'Tem o vestido azul no P?' })
      end
    end

    test 'does nothing when the account has no whatsapp_config at all' do
      assert_no_difference(['WhatsappConversation.count', 'WhatsappConversationMessage.count']) do
        perform_job(message: { 'conversation' => 'Tem o vestido azul no P?' })
      end
    end

    test 'creates the conversation and the contact for a new client when enabled' do
      enable_sales_assistant!

      assert_difference('WhatsappConversation.count', 1) do
        assert_difference('WhatsappConversationMessage.count', 1) do
          perform_job(message: { 'conversation' => 'Tem o vestido azul no P?' }, push_name: 'Maria Cliente')
        end
      end

      conversation = WhatsappConversation.last
      assert_equal PHONE, conversation.phone
      assert_equal 'Maria Cliente', conversation.contact.name

      msg = WhatsappConversationMessage.last
      assert_equal 'text', msg.message_type
      assert_equal 'Tem o vestido azul no P?', msg.body
    end

    test 'tags the message with the matching catalog product' do
      enable_sales_assistant!
      product = create_product(@account, name: 'Retatrutida', keywords: %w[retatrutida reta])

      perform_job(message: { 'conversation' => 'Vocês tem Retatrutida?' })

      assert_equal product, WhatsappConversationMessage.last.product
    end

    test 'reuses an existing contact matched by phone suffix instead of duplicating it' do
      enable_sales_assistant!
      existing = create_contact(@account, name: 'Maria Já Cadastrada', cell_phone: PHONE)

      assert_difference('WhatsappConversationMessage.count', 1) do
        assert_no_difference('Contact.count') do
          perform_job(message: { 'conversation' => 'oi' })
        end
      end

      assert_equal existing, WhatsappConversation.last.contact
    end

    test 'messages from the connected number (from_me) are stored without creating a contact' do
      enable_sales_assistant!

      assert_difference('WhatsappConversationMessage.count', 1) do
        assert_no_difference('Contact.count') do
          perform_job(key: base_key(from_me: true), message: { 'conversation' => 'Chegou vestido novo, confiram!' })
        end
      end

      msg = WhatsappConversationMessage.last
      assert msg.from_me
      assert_nil WhatsappConversation.last.contact
    end

    test 'duplicate wamid is processed only once' do
      enable_sales_assistant!
      key = base_key

      assert_difference('WhatsappConversationMessage.count', 1) do
        perform_job(key: key, message: { 'conversation' => 'oi' })
        perform_job(key: key, message: { 'conversation' => 'oi' })
      end
    end

    test 'audio message is downloaded and transcribed via Whisper' do
      enable_sales_assistant!
      WhatsApp::EvolutionApiClient.stubs(:download_media).returns(
        { base64: Base64.strict_encode64('fake'), mimetype: 'audio/ogg', filename: 'ptt.ogg' }
      )
      Coaching::TranscribeAudioService.any_instance.stubs(:call).returns('Quero duas unidades')

      perform_job(message: { 'audioMessage' => { 'url' => 'fake' } })

      msg = WhatsappConversationMessage.last
      assert_equal 'audio', msg.message_type
      assert_equal 'Quero duas unidades', msg.body
    end

    test 'audio is not downloaded/transcribed when the account has no AI credits left' do
      enable_sales_assistant!
      Coaching::CreditsService.any_instance.stubs(:enough?).returns(false)
      WhatsApp::EvolutionApiClient.expects(:download_media).never

      perform_job(message: { 'audioMessage' => { 'url' => 'fake' } })

      msg = WhatsappConversationMessage.last
      assert_equal 'audio', msg.message_type
      assert_nil msg.body
    end

    test 'unknown account id does not raise' do
      assert_nothing_raised do
        WhatsApp::ProcessPrivateMessageJob.perform_now(
          account_id: -1, message_key: base_key, message_body: { 'conversation' => 'oi' }, from: PHONE
        )
      end
    end

    test 'blank phone does not raise and does not create a conversation' do
      enable_sales_assistant!

      assert_no_difference('WhatsappConversation.count') do
        assert_nothing_raised do
          WhatsApp::ProcessPrivateMessageJob.perform_now(
            account_id: @account.id, message_key: base_key, message_body: { 'conversation' => 'oi' }, from: ''
          )
        end
      end
    end

    private

    def enable_sales_assistant!
      @account.create_whatsapp_config!(sales_assistant_enabled: true)
    end

    def base_key(from_me: false)
      { 'fromMe' => from_me, 'id' => "MSG-#{SecureRandom.hex(4)}" }
    end

    def perform_job(key: base_key, message: {}, push_name: nil)
      WhatsApp::ProcessPrivateMessageJob.perform_now(
        account_id:   @account.id,
        message_key:  key,
        message_body: message,
        from:         PHONE,
        push_name:    push_name
      )
    end
  end
end
