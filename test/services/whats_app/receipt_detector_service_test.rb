# frozen_string_literal: true

require 'test_helper'

module WhatsApp
  class ReceiptDetectorServiceTest < ActiveSupport::TestCase
    setup do
      _, @account = register_user
    end

    test 'returns is_receipt true with the detected amount when the AI recognizes a receipt' do
      Coaching::AnthropicClient.any_instance.stubs(:chat).returns({ is_receipt: true, amount_cents: 29999 }.to_json)

      result = WhatsApp::ReceiptDetectorService.call(account: @account, base64: 'fake', mimetype: 'image/jpeg')

      assert result[:is_receipt]
      assert_equal 29999, result[:amount_cents]
    end

    test 'returns is_receipt false when the AI says the image is not a receipt' do
      Coaching::AnthropicClient.any_instance.stubs(:chat).returns({ is_receipt: false, amount_cents: nil }.to_json)

      result = WhatsApp::ReceiptDetectorService.call(account: @account, base64: 'fake', mimetype: 'image/jpeg')

      assert_not result[:is_receipt]
      assert_nil result[:amount_cents]
    end

    test 'falls back to is_receipt false when the AI response is not valid JSON' do
      Coaching::AnthropicClient.any_instance.stubs(:chat).returns('não é json')

      result = WhatsApp::ReceiptDetectorService.call(account: @account, base64: 'fake', mimetype: 'image/jpeg')

      assert_not result[:is_receipt]
      assert_nil result[:amount_cents]
    end

    test 'falls back to is_receipt false when the AI returns a blank response' do
      Coaching::AnthropicClient.any_instance.stubs(:chat).returns(nil)

      result = WhatsApp::ReceiptDetectorService.call(account: @account, base64: 'fake', mimetype: 'image/jpeg')

      assert_not result[:is_receipt]
    end

    test 'sends the image as a base64 content block to the AI client' do
      captured_messages = nil
      Coaching::AnthropicClient.any_instance.stubs(:chat).with do |args|
        captured_messages = args[:messages]
        true
      end.returns({ is_receipt: false, amount_cents: nil }.to_json)

      WhatsApp::ReceiptDetectorService.call(account: @account, base64: 'ZmFrZQ==', mimetype: 'image/png')

      image_block = captured_messages.first[:content].find { |b| b[:type] == 'image' }
      assert_equal 'ZmFrZQ==', image_block[:source][:data]
      assert_equal 'image/png', image_block[:source][:media_type]
    end
  end
end
