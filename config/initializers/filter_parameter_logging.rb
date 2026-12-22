# frozen_string_literal: true

# Be sure to restart your server when you modify this file.

# Configure parameters to be filtered from the log file. Use this to limit dissemination of
# sensitive information. See the ActiveSupport::ParameterFilter documentation for supported
# notations and behaviors.
Rails.application.config.filter_parameters += %i[
  passw secret token _key crypt salt certificate otp ssn
]

# Conteúdo de mensagens (webhooks Evolution, Meta, Twilio e envios pelo painel).
Rails.application.config.filter_parameters += [
  /\A(data|entry|sender|apikey|from|body|profilename|message|text|content|caption|transcript|phone)\z/i
]

# Os jobs de WhatsApp recebem a mensagem como argumento.
ActiveSupport.on_load(:active_job) { self.log_arguments = false }
