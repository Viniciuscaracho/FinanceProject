# frozen_string_literal: true

require 'test_helper'

module WhatsApp
  class GroupSummaryServiceTest < ActiveSupport::TestCase
    setup do
      _, @account = register_user
      @group = WhatsappGroup.create!(account: @account, group_jid: '1203630@g.us', monitored: true)
    end

    test 'returns a friendly result without calling the AI when there are no new messages' do
      Coaching::AnthropicClient.any_instance.expects(:chat).never

      summary = WhatsApp::GroupSummaryService.new(@group).call

      assert_equal 0, summary.messages_count
      assert_not summary.persisted?
    end

    test 'summarizes pending messages and persists the result' do
      create_message(body: 'Oi, tem o vestido azul no P?')
      create_message(body: 'Quero 2 unidades')

      ai_response = {
        summary_text: 'Cliente perguntou sobre o vestido azul e quer comprar 2 unidades.',
        highlights: [{ sender: 'Cliente 0000', text: 'Quer 2 unidades do vestido azul', needs_reply: true }]
      }.to_json
      Coaching::AnthropicClient.any_instance.stubs(:chat).returns(ai_response)

      assert_difference('WhatsappGroupSummary.count', 1) do
        @summary = WhatsApp::GroupSummaryService.new(@group).call
      end

      assert_equal 2, @summary.messages_count
      assert_includes @summary.summary_text, 'vestido azul'
      assert_equal 1, @summary.highlights.size
      assert_in_delta @summary.period_end.to_f, @group.reload.last_summarized_at.to_f, 1
    end

    test 'keeps the draft_reply suggested by the AI for each highlight' do
      create_message(body: 'Tem Retatrutida?')

      ai_response = {
        summary_text: 'ok',
        highlights: [{ sender: 'Maria', text: 'Perguntou sobre Retatrutida', needs_reply: true,
                        draft_reply: 'Temos Retatrutida disponível! Me chama no privado 💉' }]
      }.to_json
      Coaching::AnthropicClient.any_instance.stubs(:chat).returns(ai_response)

      summary = WhatsApp::GroupSummaryService.new(@group).call

      assert_equal 'Temos Retatrutida disponível! Me chama no privado 💉', summary.highlights.first['draft_reply']
    end

    test 'sends the product catalog as context so the AI can draft using the real auto_reply_text' do
      create_product(@account, name: 'Retatrutida', auto_reply_text: 'Retatrutida disponível, fala comigo!')
      create_message(body: 'Tem Retatrutida?')

      captured_prompt = nil
      captured_system = nil
      Coaching::AnthropicClient.any_instance.stubs(:chat).with do |args|
        captured_prompt = args[:messages].first[:content]
        captured_system = args[:system]
        true
      end.returns({ summary_text: 'ok', highlights: [] }.to_json)

      WhatsApp::GroupSummaryService.new(@group).call

      assert_includes captured_prompt, 'Retatrutida disponível, fala comigo!'
      assert_includes captured_system, 'Nunca inclua diagnóstico, indicação, dose, modo de uso'
    end

    test 'falls back gracefully when the AI response is not valid JSON' do
      create_message(body: 'oi')
      Coaching::AnthropicClient.any_instance.stubs(:chat).returns('não é json')

      summary = WhatsApp::GroupSummaryService.new(@group).call

      assert_equal 'não é json', summary.summary_text
      assert_equal [], summary.highlights
    end

    test 'only summarizes messages after the last summarized watermark' do
      create_message(body: 'mensagem antiga', created_at: 2.days.ago)
      @group.update_columns(last_summarized_at: 1.day.ago)
      create_message(body: 'mensagem nova', created_at: 1.hour.ago)

      Coaching::AnthropicClient.any_instance.stubs(:chat).returns({ summary_text: 'ok', highlights: [] }.to_json)

      summary = WhatsApp::GroupSummaryService.new(@group).call
      assert_equal 1, summary.messages_count
    end

    test 'collects the distinct products tagged on the summarized messages' do
      retatrutida = create_product(@account, name: 'Retatrutida')
      tirzepatida = create_product(@account, name: 'Tirzepatida')

      create_message(body: 'Tem Retatrutida?', product: retatrutida)
      create_message(body: 'E Tirzepatida, tem?', product: tirzepatida)
      create_message(body: 'De novo sobre Retatrutida', product: retatrutida)
      create_message(body: 'Mensagem sem produto')

      Coaching::AnthropicClient.any_instance.stubs(:chat).returns({ summary_text: 'ok', highlights: [] }.to_json)

      summary = WhatsApp::GroupSummaryService.new(@group).call

      assert_equal [retatrutida.id, tirzepatida.id].sort, summary.mentioned_product_ids.sort
    end

    test 'mentioned_product_ids is empty when no message matched a product' do
      create_message(body: 'oi, tudo bem?')
      Coaching::AnthropicClient.any_instance.stubs(:chat).returns({ summary_text: 'ok', highlights: [] }.to_json)

      summary = WhatsApp::GroupSummaryService.new(@group).call
      assert_equal [], summary.mentioned_product_ids
    end

    private

    def create_message(overrides = {})
      WhatsappGroupMessage.create!({
        account: @account, whatsapp_group: @group, sender_jid: '5511999990000@s.whatsapp.net',
        sender_phone: '5511999990000', message_type: 'text', received_at: Time.current
      }.merge(overrides))
    end
  end
end
