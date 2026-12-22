# frozen_string_literal: true

require 'test_helper'

module WhatsApp
  class QuickReplyAgentTest < ActiveSupport::TestCase
    setup do
      _, @account = register_user
      @delivery = QuickReply.create!(account: @account, title: 'Prazo', body: 'Chega em 2 dias', keywords: ['prazo'])
      @payment  = QuickReply.create!(account: @account, title: 'Pagamento', body: 'Pix ou cartão', keywords: ['pix'])
      @replies = [@payment, @delivery]
      @conversation = WhatsappConversation.create!(account: @account, phone: '5511900000009')
    end

    test 'picks the registered answer chosen by the model, even without the keyword' do
      say('chega quando?')
      ai_answers('2')

      result = run_agent

      assert_equal [[@delivery], 'ai'], [result.replies, result.source]
    end

    test 'only a registered number counts: free text, unknown numbers and NENHUMA suggest nothing' do
      ['NENHUMA', '7', 'A dose é 2,5 mg'].each_with_index do |answer, i|
        say("pergunta #{i} sobre prazo")
        ai_answers(answer)

        assert_equal [], run_agent.replies, answer
      end
    end

    test 'falls back to the keywords when the model is unavailable' do
      say('qual o prazo?')
      ai_answers(nil)

      result = run_agent

      assert_equal [[@delivery], 'keywords'], [result.replies, result.source]
    end

    test 'stays out of a conversation about restricted medicine, including follow-ups' do
      Coaching::AnthropicClient.any_instance.expects(:chat).never
      say('vocês têm tirzepatida?', at: 3.minutes.ago)
      say('sim', from_me: true, at: 2.minutes.ago)
      say('e qual o prazo?')

      result = run_agent

      assert_equal [[], 'blocked'], [result.replies, result.source]
    end

    test 'does nothing when there is no open question' do
      Coaching::AnthropicClient.any_instance.expects(:chat).never
      say('qual o prazo?', at: 2.minutes.ago)
      say('2 dias', from_me: true, at: 1.minute.ago)

      assert_equal [], run_agent.replies
    end

    test 'sends titles and keywords to the model, never the answer text' do
      say('qual o prazo?')
      sent = nil
      Coaching::AnthropicClient.any_instance.stubs(:chat).with { |args| sent = args[:messages].first[:content] }.returns('1')

      run_agent

      assert_includes sent, 'Prazo | palavras: prazo'
      assert_not_includes sent, 'Chega em 2 dias'
      assert_not_includes sent, 'Pix ou cartão'
    end

    private

    def run_agent
      QuickReplyAgent.new(@conversation, @replies).call
    end

    def ai_answers(text)
      Coaching::AnthropicClient.any_instance.stubs(:chat).returns(text)
    end

    def say(text, from_me: false, at: Time.current)
      WhatsappConversationMessage.create!(account: @account, whatsapp_conversation: @conversation, from_me: from_me,
                                          message_type: 'text', body: text, received_at: at, created_at: at)
    end
  end
end
