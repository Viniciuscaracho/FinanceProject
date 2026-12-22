# frozen_string_literal: true

module Api
  module V1
    class AuthController < Api::V1::ApplicationController
      PUBLIC_ACTIONS = %i[
        login login_simple google_oauth_url google_oauth_callback
        firebase_login supabase_login register dev_login google_auth_health
      ].freeze

      skip_before_action :authenticate_user!,       only: PUBLIC_ACTIONS
      skip_before_action :set_current_account,      only: PUBLIC_ACTIONS
      skip_before_action :create_or_refresh_session, only: PUBLIC_ACTIONS
      before_action :set_user, only: [:me, :logout, :accept_terms]
      before_action :force_json_format

      rescue_from StandardError, with: :handle_error

      def force_json_format
        request.format = :json
      end

      def handle_error(exception)
        Rails.logger.error "=== Erro em AuthController ==="
        Rails.logger.error "Exception: #{exception.class.name}"
        Rails.logger.error "Message: #{exception.message}"
        Rails.logger.error exception.backtrace.first(10).join("\n")

        return if performed?

        render json: {
          success: false,
          error: ENV['API_ERROR_DETAILS'] == 'true' ? "Erro interno do servidor: #{exception.message}" : "Erro interno do servidor",
          details: ENV['API_ERROR_DETAILS'] == 'true' ? exception.backtrace.first(10) : nil
        }, status: :internal_server_error
      end

      def login
        user = User.where(email: params[:email]).first

        return render json: { success: false, error: 'Email ou senha inválidos' }, status: :unauthorized unless user

        if user.provider.present?
          return render json: {
            success: false,
            error: 'Este usuário foi criado via autenticação social. Use o login via ' + user.provider.capitalize + ' ou redefina sua senha.',
            oauth_user: true,
            provider: user.provider
          }, status: :unauthorized
        end

        if user.valid_password?(params[:password])
          render json: { success: true, user: user_data(user), token: generate_token(user) }
        else
          render json: { success: false, error: 'Email ou senha inválidos' }, status: :unauthorized
        end
      end

      def firebase_login
        data = params.permit(:uid, :email, :name, :photo_url, :provider)
        user = User.find_or_initialize_by(uid: data[:uid])

        if user.new_record?
          user.email = data[:email]
          user.first_name = data[:name]&.split(' ')&.first || ''
          user.last_name = data[:name]&.split(' ')&.last || ''
          user.provider = data[:provider] || 'firebase'
          user.password = Devise.friendly_token[0, 20]

          if user.accounts.empty?
            account = Account.create!(name: "Conta Principal", account_type: 'personal', default_currency: 'BRL')
            user.accounts << account
          end

          return render json: { success: false, error: 'Erro ao criar usuário', details: user.errors.full_messages }, status: :unprocessable_entity unless user.save
        else
          user.update(
            email: data[:email],
            first_name: data[:name]&.split(' ')&.first || user.first_name,
            last_name: data[:name]&.split(' ')&.last || user.last_name
          )
        end

        sign_in user

        render json: { success: true, user: user_data(user), token: generate_token(user) }
      rescue => e
        Rails.logger.error "Firebase login error: #{e.class}: #{e.message}"
        render json: { success: false, error: 'Erro interno do servidor' }, status: :internal_server_error
      end

      def supabase_login
        access_token = params[:access_token] || request.headers['Authorization']&.gsub(/^Bearer /, '')

        return render json: { success: false, error: 'Token de acesso não fornecido' }, status: :unauthorized unless access_token.present?

        user = Supabase::Auth.get_user_from_token(access_token)

        return render json: { success: false, error: 'Token inválido ou expirado' }, status: :unauthorized unless user

        token = Supabase::Auth.generate_access_token(user)

        render json: { success: true, user: user_data(user), token: token, supabase_token: access_token }
      rescue => e
        render json: { success: false, error: 'Erro interno do servidor' }, status: :internal_server_error
      end

      def google_oauth_url
        cid = google_client_id
        if cid.blank?
          Rails.logger.error "[GoogleOAuth] GOOGLE_CLIENT_ID não configurado"
          return render json: { error: 'Autenticação Google não configurada no servidor' }, status: :service_unavailable
        end

        redirect_uri = google_callback_uri
        render json: {
          auth_url: "https://accounts.google.com/o/oauth2/v2/auth?" + URI.encode_www_form(
            client_id:     cid,
            redirect_uri:  redirect_uri,
            scope:         'openid email profile',
            response_type: 'code',
            access_type:   'offline',
            prompt:        'consent'
          )
        }
      end

      def google_oauth_callback
        if params[:code].blank?
          Rails.logger.error "[GoogleOAuth] No code received. params: #{params.to_unsafe_h.except('controller', 'action').inspect}"
          return redirect_to "#{frontend_url}/auth/google?error=no_code", allow_other_host: true
        end

        token_response = exchange_code_for_token(params[:code])
        if token_response[:error]
          Rails.logger.error "[GoogleOAuth] Token exchange failed: #{token_response[:error]}"
          return redirect_to "#{frontend_url}/auth/google?error=#{CGI.escape("token_exchange: #{token_response[:error]}")}", allow_other_host: true
        end

        user_info = get_google_user_info(token_response[:access_token])
        if user_info[:error]
          Rails.logger.error "[GoogleOAuth] User info failed: #{user_info[:error]}"
          return redirect_to "#{frontend_url}/auth/google?error=#{CGI.escape("user_info: #{user_info[:error]}")}", allow_other_host: true
        end

        user = User.from_omniauth_data(user_info)

        if user.persisted?
          redirect_to "#{frontend_url}/auth/google?token=#{CGI.escape(generate_token(user))}", allow_other_host: true
        else
          Rails.logger.error "[GoogleOAuth] User save failed: #{user.errors.full_messages.inspect}"
          error_msg = CGI.escape(user.errors.full_messages.join(', '))
          redirect_to "#{frontend_url}/auth/google?error=#{error_msg}", allow_other_host: true
        end
      end

      def me
        return render json: { error: 'Usuário não encontrado' }, status: :unauthorized unless @user

        render json: { user: user_data(@user) }
      rescue => e
        Rails.logger.error "me action error: #{e.class}: #{e.message}"
        render json: { error: "Erro ao obter dados do usuário" }, status: :internal_server_error
      end

      def logout
        render json: { success: true, message: 'Logout realizado com sucesso' }
      end

      def accept_terms
        @user.update_columns(
          accepted_terms_at:   Time.current,
          accepted_privacy_at: Time.current
        )
        render json: { success: true, user: user_data(@user) }
      end

      # Diagnóstico público do Google Auth — sem credenciais no response.
      # GET /api/v1/auth/google_auth_health
      def google_auth_health
        cid         = google_client_id
        callback    = google_callback_uri
        fe_url      = frontend_url
        ssl_ok      = request.ssl?
        proto_hdr   = request.headers['X-Forwarded-Proto']
        rails_env   = Rails.env

        render json: {
          ok:                     cid.present?,
          rails_env:              rails_env,
          client_id_configured:  cid.present?,
          callback_uri:          callback,
          frontend_url:          fe_url,
          request_ssl:           ssl_ok,
          x_forwarded_proto:     proto_hdr,
          request_base_url:      request.base_url,
          registered_uri_expected: callback,
          note: cid.present? ? "Configuração OK. Verifique se callback_uri está cadastrada no Google Console." :
                               "ERRO: GOOGLE_CLIENT_ID não configurado (env var nem credentials)."
        }
      end

      def dev_login
        return render json: { success: false, error: 'Não disponível' }, status: :forbidden unless Rails.env.development? && ENV['ALLOW_DEV_LOGIN'] == 'true'

        user = User.find_by(email: params[:email].to_s.strip.downcase)
        return render json: { success: false, error: 'Usuário não encontrado' }, status: :not_found unless user

        render json: { success: true, user: user_data(user), token: generate_token(user) }
      rescue => e
        render json: { success: false, error: e.message }, status: :internal_server_error
      end

      def login_simple
        user = User.find_by(email: params[:email])

        return render json: { success: false, error: 'Email ou senha inválidos' }, status: :unauthorized unless user

        if user.provider.present?
          return render json: {
            success: false,
            error: 'Este usuário foi criado via autenticação social. Use o login via ' + user.provider.capitalize + ' ou redefina sua senha.',
            oauth_user: true,
            provider: user.provider
          }, status: :unauthorized
        end

        return render json: { success: false, error: 'Email ou senha inválidos' }, status: :unauthorized unless user.valid_password?(params[:password])

        render json: { success: true, user: user_data(user), token: generate_token(user) }
      rescue => e
        Rails.logger.error "login_simple error: #{e.class}: #{e.message}"
        return if performed?
        render json: { success: false, error: 'Erro ao processar login' }, status: :internal_server_error
      end

      def register
        email = params[:email].to_s.strip.downcase
        password = params[:password].to_s
        full_name = params[:name].to_s.strip
        account_name = params[:account_name].to_s.strip.presence || full_name
        document = params[:document].to_s.strip.presence

        return render json: { success: false, error: 'Preencha todos os campos obrigatórios' }, status: :unprocessable_entity if email.blank? || password.blank? || full_name.blank?
        return render json: { success: false, error: 'Este e-mail já está cadastrado' }, status: :unprocessable_entity if User.exists?(email: email)

        first_name, last_name = full_name.split(' ', 2).then { |parts| [parts[0], parts[1].to_s] }

        return render json: { success: false, error: 'Nome deve ter pelo menos 3 caracteres' }, status: :unprocessable_entity if first_name.length < 3

        ActiveRecord::Base.transaction do
          user = User.new(
            email: email,
            password: password,
            password_confirmation: password,
            first_name: first_name,
            last_name: last_name,
            accepted_terms_at: Time.current,
            accepted_privacy_at: Time.current
          )
          user.skip_confirmation!
          user.save!

          account = user.account
          if account&.company
            company_attrs = { first_name: account_name, last_name: nil }
            company_attrs[:document_1] = document if document.present?
            account.company.update_columns(**company_attrs)
          end

          Current.user = user
          Current.account = account

          render json: { success: true, user: user_data(user), token: generate_token(user) }
        end
      rescue ActiveRecord::RecordInvalid => e
        render json: { success: false, error: e.record.errors.full_messages.first || 'Erro ao criar conta' }, status: :unprocessable_entity
      rescue => e
        Rails.logger.error "Register error: #{e.class}: #{e.message}\n#{e.backtrace.first(5).join("\n")}"
        render json: { success: false, error: "Erro interno ao criar conta. Tente novamente." }, status: :internal_server_error
      end

      private

      def set_user
        @user = current_user
      end

      def user_data(user)
        Current.user = user unless Current.user == user

        account = if Current.account.present?
                    Current.account
                  elsif user.account.present?
                    user.account
                  elsif user.accounts.any?
                    user.accounts.first
                  end

        Current.account = account if account.present? && Current.account != account

        is_account_admin = false
        is_account_owner = false
        if account
          account_user = user.current_account_user
          is_account_admin = account_user&.admin? || false
          is_account_owner = user.current_account_owner? || false
        end

        account_data = if account
                         {
                           id: account.id,
                           prefix_id: account.prefix_id,
                           name: account.name,
                           admin: account.admin == true,
                           account_type:     account.account_type,
                           self_contact_id:  account.preferences&.dig('self_contact_id')
                         }
                       end

        {
          id: user.id,
          email: user.email,
          first_name: user.first_name || '',
          last_name: user.last_name || '',
          name: user.name || '',
          phone_number: user.phone_number,
          preferred_language: user.preferred_language,
          admin: user.admin? || false,
          account_admin: is_account_admin,
          account_owner: is_account_owner,
          account_user_id: account_user&.id,
          role: account_user&.role,
          account: account_data,
          needs_terms_acceptance: user.accepted_terms_at.nil?
        }
      rescue => e
        Rails.logger.error "[user_data] #{e.class}: #{e.message}"
        {
          id: user.id,
          email: user.email,
          first_name: user.first_name || '',
          last_name: user.last_name || '',
          name: user.name || '',
          preferred_language: user.preferred_language,
          admin: false,
          account_admin: false,
          account_owner: false,
          account: nil
        }
      end

      def generate_token(user)
        Base64.strict_encode64({ user_id: user.id, email: user.email, exp: 24.hours.from_now.to_i }.to_json)
      end

      # Lê o Client ID do Google: env var tem prioridade, credentials como fallback.
      # dotenv-rails só carrega .env em dev/test, logo em prod a env var precisa ser
      # setada explicitamente no servidor (EasyPanel / Docker env) OU nas credentials.
      def google_client_id
        ENV['GOOGLE_CLIENT_ID'].presence ||
          Rails.application.credentials.dig(:google, :client_id)
      end

      def google_client_secret
        ENV['GOOGLE_CLIENT_SECRET'].presence ||
          Rails.application.credentials.dig(:google, :client_secret)
      end

      def google_callback_uri
        base = ENV['API_BASE_URL'].presence ||
               Rails.application.credentials.dig(:api_base_url) ||
               request.base_url
        "#{base}/api/v1/auth/google_oauth_callback"
      end

      def exchange_code_for_token(code)
        uri = URI('https://oauth2.googleapis.com/token')
        http = Net::HTTP.new(uri.host, uri.port)
        http.use_ssl = true
        http.open_timeout = 10
        http.read_timeout = 10

        http_request = Net::HTTP::Post.new(uri)
        http_request['Content-Type'] = 'application/x-www-form-urlencoded'
        http_request.body = URI.encode_www_form({
          client_id:     google_client_id,
          client_secret: google_client_secret,
          code:          code,
          grant_type:    'authorization_code',
          redirect_uri:  google_callback_uri
        })

        response = http.request(http_request)
        data = JSON.parse(response.body)

        if response.code == '200'
          { access_token: data['access_token'] }
        else
          Rails.logger.error "[GoogleOAuth] Token exchange HTTP #{response.code}: #{data.inspect}"
          { error: data['error_description'] || data['error'] || 'Erro ao trocar código por token' }
        end
      rescue Net::OpenTimeout, Net::ReadTimeout => e
        Rails.logger.error "[GoogleOAuth] Timeout connecting to Google: #{e.message}"
        { error: "Timeout ao conectar com Google" }
      rescue => e
        { error: "Erro na comunicação com Google: #{e.message}" }
      end

      def frontend_url
        ENV['FRONTEND_URL'].presence ||
          Rails.application.credentials.dig(:frontend_url) ||
          'http://localhost:5173'
      end

      def get_google_user_info(access_token)
        uri = URI('https://www.googleapis.com/oauth2/v2/userinfo')
        http = Net::HTTP.new(uri.host, uri.port)
        http.use_ssl = true

        request = Net::HTTP::Get.new(uri)
        request['Authorization'] = "Bearer #{access_token}"

        response = http.request(request)
        data = JSON.parse(response.body)

        if response.code == '200'
          { provider: 'google_oauth2', uid: data['id'], email: data['email'], first_name: data['given_name'], last_name: data['family_name'], name: data['name'] }
        else
          { error: 'Erro ao obter informações do usuário' }
        end
      rescue => e
        { error: "Erro na comunicação com Google: #{e.message}" }
      end
    end
  end
end
