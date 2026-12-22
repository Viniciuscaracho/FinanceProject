# frozen_string_literal: true

require 'test_helper'

module WhatsApp
  class AutoQuickReplyTest < ActiveSupport::TestCase
    setup do
      _, @account = register_user
      @config = @account.whatsapp_config || @account.create_whatsapp_config!
      @config.update!(auto_quick_reply: true, allowed_hours_start: 0, allowed_hours_end: 24)
      @reply = QuickReply.create!(account: @account, title: 'Prazo', body: 'Chega em 2 dias úteis!', keywords: ['prazo'])
      @conversation = WhatsappConversation.create!(account: @account, phone: '5511900000010')
    end

    test 'sends the registered text untouched and records it' do
      ai_answers('1')
      EvolutionApiClient.expects(:send_message)
                        .with(account: @account, phone: @conversation.phone, message: 'Chega em 2 dias úteis!')
                        .returns(success: true)

      AutoQuickReply.call(say('chega quando?'))

      assert_equal 'Chega em 2 dias úteis!', @conversation.whatsapp_conversation_messages.where(from_me: true).sole.body
    end

    test 'sends nothing when off, without an AI choice, about medicine, or repeating itself' do
      EvolutionApiClient.expects(:send_message).once.returns(success: true)

      @config.update!(auto_quick_reply: false)
      AutoQuickReply.call(say('qual o prazo?'))
      @config.update!(auto_quick_reply: true)
      ai_answers(nil)
      AutoQuickReply.call(say('e o prazo?'))
      ai_answers('1')
      AutoQuickReply.call(say('prazo?'))
      AutoQuickReply.call(say('prazo de novo?'))
      AutoQuickReply.call(say('qual o prazo da tirzepatida?'))
    end

    test 'stores the answer text encrypted' do
      stored = QuickReply.connection.select_value("SELECT body FROM quick_replies WHERE id = #{@reply.id.to_i}")

      assert_not_includes stored, 'Chega em 2 dias'
      assert_equal 'Chega em 2 dias úteis!', @reply.reload.body
    end

    private

    def ai_answers(text)
      Coaching::AnthropicClient.any_instance.stubs(:chat).returns(text)
    end

    def say(text)
      WhatsappConversationMessage.create!(account: @account, whatsapp_conversation: @conversation,
                                          message_type: 'text', body: text, received_at: Time.current)
    end
  end
end
