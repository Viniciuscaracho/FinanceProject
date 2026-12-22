# frozen_string_literal: true

require 'test_helper'

module Api
  module V1
    class CreativesBulkTest < ActionDispatch::IntegrationTest
      setup do
        user, @account = register_user
        @headers = { 'Authorization' => "Bearer #{generate_auth_token(user)}" }
        _, @other = register_user
        @mine = [creative(@account), creative(@account)]
        @foreign = creative(@other)
      end

      test 'pauses and rewrites the selected creatives of the account only' do
        patch '/api/v1/creatives/bulk', params: { ids: ids, active: false, description: 'natal' },
                                        headers: @headers, as: :json

        assert_response :no_content
        assert_equal [[false, 'natal']] * 2, @mine.map { |c| c.reload.values_at(:active, :description) }
        assert_equal [true, 'x'], @foreign.reload.values_at(:active, :description)
      end

      test 'changes nothing when the new description is invalid' do
        patch '/api/v1/creatives/bulk', params: { ids: ids, description: '' }, headers: @headers, as: :json

        assert_response :unprocessable_entity
        assert_equal %w[x x], @mine.map { |c| c.reload.description }
      end

      test 'deletes the selected creatives of the account only' do
        delete '/api/v1/creatives/bulk', params: { ids: ids }, headers: @headers, as: :json

        assert_response :no_content
        assert_equal [@foreign.id], Creative.unscoped.where(id: ids).pluck(:id)
      end

      private

      def ids
        (@mine + [@foreign]).map(&:id)
      end

      def creative(account)
        ActsAsTenant.with_tenant(account) do
          record = Creative.new(account: account, title: 'c', description: 'x')
          record.image.attach(io: StringIO.new('img'), filename: 'a.png', content_type: 'image/png', identify: false)
          record.save!
          record.image.attachment.update_column(:account_id, account.id)
          record
        end
      end
    end
  end
end
