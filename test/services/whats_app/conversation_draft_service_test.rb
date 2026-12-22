# frozen_string_literal: true

require 'test_helper'

module WhatsApp
  class ConversationDraftServiceTest < ActiveSupport::TestCase
    setup do
      _, @account = register_user
      @conversation = WhatsappConversation.create!(account: @account, phone: '5511999990000', push_name: 'Maria')
    end

    test 'returns a friendly result without calling the AI when there are no new messages' do
      Coaching::AnthropicClient.any_instance.expects(:chat).never

      draft = WhatsApp::ConversationDraftService.new(@conversation).call

      assert_equal 0, draft.messages_count
      assert_not draft.persisted?
    end

    test 'drafts a reply for pending messages and persists the result' do
      create_message(body: 'Oi, tem o vestido azul no P?')
      create_message(body: 'Quero 2 unidades')

      ai_response = { draft_text: 'Oi Maria! Temos sim, quer que eu separe 2 unidades pra você?' }.to_json
      Coaching::AnthropicClient.any_instance.stubs(:chat).returns(ai_response)

      assert_difference('WhatsappConversationDraft.count', 1) do
        @draft = WhatsApp::ConversationDraftService.new(@conversation).call
      end

      assert_equal 2, @draft.messages_count
      assert_includes @draft.draft_text, 'separe 2 unidades'
      assert_in_delta @draft.period_end.to_f, @conversation.reload.last_draft_generated_at.to_f, 1
    end

    test 'sends the product catalog as context so the AI can draft using the real auto_reply_text' do
      create_product(@account, name: 'Colageno', auto_reply_text: 'Colageno disponível, fala comigo!')
      create_message(body: 'Tem Colageno?')

      captured_prompt = nil
      captured_system = nil
      Coaching::AnthropicClient.any_instance.stubs(:chat).with do |args|
        captured_prompt = args[:messages].first[:content]
        captured_system = args[:system]
        true
      end.returns({ draft_text: 'ok' }.to_json)

      WhatsApp::ConversationDraftService.new(@conversation).call

      assert_includes captured_prompt, 'Colageno disponível, fala comigo!'
      assert_includes captured_system, 'Sem sermão'
    end

    test 'replaces sent quick replies with their title, including echoes, pastes and edited ones' do
      QuickReply.create!(account: @account, title: 'Frete', body: "Frete fixo de R$ 15\npara toda a cidade")
      create_message(body: 'quanto é o frete?')
      create_message(body: "Frete fixo de R$ 15\npara toda a cidade", from_me: true)
      create_message(body: 'Oi! Frete fixo de R$ 15 para toda a cidade, ok?', from_me: true)
      create_message(body: 'texto que depois foi editado', from_me: true, raw: { 'quick_reply_title' => 'Prazo' })
      sent = nil
      Coaching::AnthropicClient.any_instance.stubs(:chat).with { |args| sent = args[:messages].first[:content] }
                               .returns({ draft_text: 'ok' }.to_json)

      WhatsApp::ConversationDraftService.new(@conversation).call

      assert_not_includes sent, 'Frete fixo'
      assert_not_includes sent, 'foi editado'
      assert_equal 2, sent.scan('[resposta pronta enviada: Frete]').size
      assert_includes sent, '[resposta pronta enviada: Prazo]'
      assert_includes sent, 'quanto é o frete?'
    end

    test 'falls back gracefully when the AI response is not valid JSON' do
      create_message(body: 'oi')
      Coaching::AnthropicClient.any_instance.stubs(:chat).returns('não é json')

      draft = WhatsApp::ConversationDraftService.new(@conversation).call

      assert_equal 'não é json', draft.draft_text
    end

    test 'only drafts messages after the last draft watermark' do
      create_message(body: 'mensagem antiga', created_at: 2.days.ago)
      @conversation.update_columns(last_draft_generated_at: 1.day.ago)
      create_message(body: 'mensagem nova', created_at: 1.hour.ago)

      Coaching::AnthropicClient.any_instance.stubs(:chat).returns({ draft_text: 'ok' }.to_json)

      draft = WhatsApp::ConversationDraftService.new(@conversation).call
      assert_equal 1, draft.messages_count
    end

    test 'collects the distinct products tagged on the drafted messages' do
      colageno = create_product(@account, name: 'Colageno')
      serum = create_product(@account, name: 'Serum')

      create_message(body: 'Tem Colageno?', product: colageno)
      create_message(body: 'E Serum, tem?', product: serum)
      create_message(body: 'De novo sobre Colageno', product: colageno)
      create_message(body: 'Mensagem sem produto')

      Coaching::AnthropicClient.any_instance.stubs(:chat).returns({ draft_text: 'ok' }.to_json)

      draft = WhatsApp::ConversationDraftService.new(@conversation).call

      assert_equal [colageno.id, serum.id].sort, draft.mentioned_product_ids.sort
    end

    test 'mentioned_product_ids is empty when no message matched a product' do
      create_message(body: 'oi, tudo bem?')
      Coaching::AnthropicClient.any_instance.stubs(:chat).returns({ draft_text: 'ok' }.to_json)

      draft = WhatsApp::ConversationDraftService.new(@conversation).call
      assert_equal [], draft.mentioned_product_ids
    end

    private

    def create_message(overrides = {})
      WhatsappConversationMessage.create!({
        account: @account, whatsapp_conversation: @conversation,
        message_type: 'text', received_at: Time.current
      }.merge(overrides))
    end
  end
end
