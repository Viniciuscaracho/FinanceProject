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

    test 'puts a short AI sentence before the registered text' do
      Coaching::AnthropicClient.any_instance.stubs(:chat).returns('1', 'Claro, amiga! Olha só 💕')
      EvolutionApiClient.expects(:send_message)
                        .with(account: @account, phone: @conversation.phone,
                              message: "Claro, amiga! Olha só 💕\n\nChega em 2 dias úteis!")
                        .returns(success: true)

      AutoQuickReply.call(say('chega quando?'))
    end

    test 'sends nothing when off, without an AI choice, about medicine, or repeating itself' do
      EvolutionApiClient.expects(:send_message).once.returns(success: true)
      # Conversa já em andamento: não cabe saudação.
      say('olá, posso ajudar?').update!(from_me: true)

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

    test 'greets once at the start of a conversation, with the store link' do
      Storefront.create!(account: @account, slug: 'loja-teste', title: 'Loja', pix_key: 'a@pix.test',
                         whatsapp_phone: '11988887777', active: true)
      Coaching::AnthropicClient.any_instance.stubs(:chat).returns('NENHUMA', 'Oi! Qual a sua dúvida?', 'NENHUMA')
      EvolutionApiClient.expects(:send_message).once.returns(success: true)

      AutoQuickReply.call(say('oii'))
      AutoQuickReply.call(say('tudo bem?'))

      sent = @conversation.whatsapp_conversation_messages.where(from_me: true).sole.body
      assert_match %r{\AOi! Qual a sua dúvida\?\n\nVeja nossos produtos: .+/loja/loja-teste\z}, sent
    end

    test 'greets with a fixed text when the model is unavailable' do
      ai_answers(nil)
      EvolutionApiClient.expects(:send_message)
                        .with(account: @account, phone: @conversation.phone, message: Greeting::FALLBACK)
                        .returns(success: true)

      AutoQuickReply.call(say('oii'))
    end

    test 'with a list of numbers, only conversations on them are answered' do
      ai_answers('1')
      EvolutionApiClient.expects(:send_message).once.returns(success: true)

      # Conversa sem número identificado: fica de fora.
      @config.update!(automations: { 'auto_reply_numbers' => ['5511988880000'] })
      AutoQuickReply.call(say('qual o prazo?'))

      number = @account.whatsapp_numbers.create!(purpose: 'private', provider: 'evolution',
                                                 external_id: 'teste', display_phone: '5511988880000')
      @conversation.update!(whatsapp_number: number)
      AutoQuickReply.call(say('e o prazo?'))
    end

    test 'classifies only the message that just arrived' do
      say('quero saber sobre outro assunto')
      Coaching::AnthropicClient.any_instance.expects(:chat)
                               .with { |args| !args[:messages].first[:content].include?('outro assunto') }
                               .twice.returns('1')
      EvolutionApiClient.expects(:send_message).once.returns(success: true)

      AutoQuickReply.call(say('chega quando?'))
    end

    test 'virtual assistant answers unknown subjects once per hour, and skipped replies stay out' do
      @config.update!(automations: { 'auto_reply_fallback' => 'Sou o assistente virtual.',
                                     'auto_reply_skip' => ['Prazo'] })
      Coaching::AnthropicClient.any_instance.stubs(:chat).returns('1')
      EvolutionApiClient.expects(:send_message)
                        .with(account: @account, phone: @conversation.phone, message: 'Sou o assistente virtual.')
                        .once.returns(success: true)

      AutoQuickReply.call(say('qual o prazo?'))
      AutoQuickReply.call(say('e o prazo?'))
    end

    test 'with the assistant on, unknown subjects get a generated answer' do
      @config.update!(automations: { 'auto_reply_assistant' => true })
      say('oi').update!(from_me: true)
      Coaching::AnthropicClient.any_instance.stubs(:chat).returns('NENHUMA', 'Posso ajudar com a loja!')
      EvolutionApiClient.expects(:send_message)
                        .with(account: @account, phone: @conversation.phone, message: 'Posso ajudar com a loja!')
                        .returns(success: true)

      AutoQuickReply.call(say('fale sobre o fulano'))
    end

    test 'with the assistant on, a keyword sends the registered answer instead of a generated one' do
      @config.update!(automations: { 'auto_reply_assistant' => true })
      # Escolha da resposta e frase de abertura; o assistente não é chamado.
      Coaching::AnthropicClient.any_instance.expects(:chat).twice.returns('NENHUMA')
      EvolutionApiClient.expects(:send_message)
                        .with(account: @account, phone: @conversation.phone, message: 'Chega em 2 dias úteis!')
                        .returns(success: true)

      AutoQuickReply.call(say('me diz o prazo'))
    end

    test 'the assistant greets only on the first contact' do
      @config.update!(automations: { 'auto_reply_assistant' => true })
      Coaching::AnthropicClient.any_instance.stubs(:chat)
                               .returns('NENHUMA', 'Oi! 😊 Posso ajudar.', 'NENHUMA', 'Oi, Maria! 😊 temos sim.')
      EvolutionApiClient.stubs(:send_message).returns(success: true)

      AutoQuickReply.call(say('quero ajuda'))
      AutoQuickReply.call(say('tem azul?'))

      sent = @conversation.whatsapp_conversation_messages.where(from_me: true).order(:id).pluck(:body)
      assert_equal ['Oi! 😊 Posso ajudar.', 'Temos sim.'], sent
    end

    test 'the assistant never sends a link other than the store' do
      @config.update!(automations: { 'auto_reply_assistant' => true })
      say('oi').update!(from_me: true)
      Coaching::AnthropicClient.any_instance.stubs(:chat).returns('NENHUMA', 'Compre em https://outro.example')
      EvolutionApiClient.expects(:send_message).never

      AutoQuickReply.call(say('me manda o link'))
    end

    test 'attaches the creative the AI picks, and does not repeat it' do
      creative = create_creative
      @config.update!(automations: { 'auto_reply_assistant' => true })
      say('oi').update!(from_me: true)
      # Na segunda vez o criativo já foi enviado: o seletor não chama a IA.
      Coaching::AnthropicClient.any_instance.stubs(:chat)
                               .returns('NENHUMA', 'Temos sim.', '1', 'NENHUMA', 'Temos verde também.')
      EvolutionApiClient.expects(:send_image).with { |args| args[:caption] == 'Temos sim.' }.once.returns(success: true)
      EvolutionApiClient.expects(:send_message)
                        .with(account: @account, phone: @conversation.phone, message: 'Temos verde também.')
                        .returns(success: true)

      AutoQuickReply.call(say('tem azul?'))
      AutoQuickReply.call(say('e verde?'))

      sent = @conversation.whatsapp_conversation_messages.where("raw ->> 'creative_id' = ?", creative.id.to_s).sole
      assert_equal '[imagem: Coleção azul] Temos sim.', sent.body
    end

    test 'sends only the text when the image fails or the creative is paused' do
      creative = create_creative
      ai_answers('1')
      EvolutionApiClient.expects(:send_image).once.returns(success: false)
      EvolutionApiClient.expects(:send_message).twice.returns(success: true)

      AutoQuickReply.call(say('qual o prazo?'))
      creative.update!(active: false)
      travel AutoQuickReply::REPEAT_WINDOW + 1.minute
      AutoQuickReply.call(say('e o prazo?'))
    end

    test 'stores the answer text encrypted' do
      stored = QuickReply.connection.select_value("SELECT body FROM quick_replies WHERE id = #{@reply.id.to_i}")

      assert_not_includes stored, 'Chega em 2 dias'
      assert_equal 'Chega em 2 dias úteis!', @reply.reload.body
    end

    private

    def create_creative
      creative = Creative.new(account: @account, title: 'Coleção azul', description: 'perguntas sobre a cor azul')
      creative.image.attach(io: StringIO.new('img'), filename: 'azul.png', content_type: 'image/png', identify: false)
      creative.save!
      creative.image.attachment.update_column(:account_id, @account.id)
      creative
    end

    def ai_answers(text)
      Coaching::AnthropicClient.any_instance.stubs(:chat).returns(text)
    end

    def say(text)
      WhatsappConversationMessage.create!(account: @account, whatsapp_conversation: @conversation,
                                          message_type: 'text', body: text, received_at: Time.current)
    end
  end
end
