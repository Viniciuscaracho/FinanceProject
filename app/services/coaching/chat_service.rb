# frozen_string_literal: true

module Coaching
  class ChatService
    MAX_EVENTS  = 40
    MAX_HISTORY = 20  # pares de turnos
    MAX_TOKENS  = 1500

    def initialize(contact, message:, history: [])
      @contact = contact
      @message = message.to_s.strip
      @history = Array(history).last(MAX_HISTORY)
    end

    def call
      return nil if @message.blank?

      AnthropicClient.new('ChatService').chat(
        system:     system_prompt,
        messages:   build_messages,
        max_tokens: MAX_TOKENS,
        contact_id: @contact.id
      )
    end

    private

    def build_messages
      valid = @history.filter_map do |turn|
        role    = turn['role'].to_s
        content = turn['content'].to_s.strip
        next unless %w[user assistant].include?(role) && content.present?
        { role: role, content: content }
      end
      valid + [{ role: 'user', content: @message }]
    end

    def system_prompt
      <<~PROMPT.strip
        Você é um assistente pessoal de coaching para #{@contact.name}.
        Responda de forma direta e útil com base nos dados abaixo.
        Hoje é #{Date.today.strftime('%d/%m/%Y')}.

        #{profile_context}

        #{training_split_context}

        #{events_context}
      PROMPT
    end

    def profile_context
      profile = @contact.coaching_profile
      return '' if profile.nil?

      lines = ['PERFIL:']
      lines << "- Objetivo: #{profile.goal}"               if profile.goal.present?
      lines << "- Limitações: #{profile.limitations}"      if profile.limitations.present?
      if profile.next_reassessment_at.present?
        days = (profile.next_reassessment_at.to_date - Date.today).to_i
        ref  = days >= 0 ? "em #{days}d" : "#{days.abs}d atrás"
        lines << "- Próxima reavaliação: #{profile.next_reassessment_at.strftime('%d/%m/%Y')} (#{ref})"
      end
      lines.join("\n")
    end

    def training_split_context
      event = TimelineEvent.for_contact(@contact.id)
                           .where("extras->>'divisao_treino' IS NOT NULL")
                           .order(created_at: :desc)
                           .first
      return '' unless event

      extras = event.extras || {}
      lines  = ['DIVISAO DE TREINO ATUAL:']
      lines << "- Modalidade: #{extras['modalidade']}"     if extras['modalidade'].present?
      lines << "- Metodo: #{extras['metodo']}"             if extras['metodo'].present?

      split = extras['divisao_treino']
      if split.is_a?(Hash) && split.any?
        lines << '- Divisao semanal:'
        split.each { |day, content| lines << "  #{day}: #{content}" }
      end

      lines.join("\n")
    end

    def events_context
      events = TimelineEvent.for_contact(@contact.id).recent.limit(MAX_EVENTS)
      return 'SEM HISTORICO AINDA.' if events.empty?

      lines = ["HISTORICO (#{events.size} registros mais recentes):"]
      events.each do |e|
        date  = e.created_at.strftime('%d/%m')
        parts = []
        parts << "Sono: #{e.sono}"                       if e.sono.present?
        parts << "Carga: #{e.carga}"                     if e.carga.present?
        parts << "Obs: #{e.observacao}"                  if e.observacao.present?
        parts << "Acao: #{e.proxima_acao}"               if e.proxima_acao.present?

        extras = e.extras || {}
        parts << "Exercicios: #{extras['exercicios']}"   if extras['exercicios'].present?
        parts << "Volume: #{extras['volume']}"           if extras['volume'].present?

        lines << "#{date}: #{parts.join(' | ')}" if parts.any?
      end
      lines.join("\n")
    end
  end
end
