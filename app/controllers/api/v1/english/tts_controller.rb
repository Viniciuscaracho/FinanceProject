# frozen_string_literal: true

module Api
  module V1
    module English
      class TtsController < Api::V1::ApplicationController
        VOICE_ID = 'pNInz6obpgDQGcFmaJgB' # Adam — American English, clear
        MODEL_ID = 'eleven_turbo_v2_5'

        def create
          text = params[:text].to_s.strip
          return render json: { error: 'Text cannot be blank' }, status: :unprocessable_entity if text.blank?
          return render json: { error: 'Text too long' }, status: :unprocessable_entity if text.length > 5000

          response = HTTParty.post(
            "https://api.elevenlabs.io/v1/text-to-speech/#{VOICE_ID}",
            timeout: 15,
            headers: {
              'xi-api-key'   => ENV['ELEVENLABS_API_KEY'],
              'Content-Type' => 'application/json',
              'Accept'       => 'audio/mpeg'
            },
            body: {
              text:           text,
              model_id:       MODEL_ID,
              voice_settings: { stability: 0.45, similarity_boost: 0.80, style: 0.2 }
            }.to_json
          )

          unless response.success?
            Rails.logger.error "[TTS] ElevenLabs #{response.code}: #{response.body.to_s.truncate(200)}"
            return render json: { error: 'TTS unavailable' }, status: :service_unavailable
          end

          send_data response.body, type: 'audio/mpeg', disposition: 'inline'
        rescue StandardError => e
          Rails.logger.error "[TTS] #{e.class}: #{e.message}"
          render json: { error: 'TTS unavailable' }, status: :service_unavailable
        end
      end
    end
  end
end
