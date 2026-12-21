# frozen_string_literal: true
#
# 4º AdSet — Profissionais de fitness (treinadores, coaches, educadores físicos)
# Uso: bin/rails runner lib/tasks/meta_ads_4o_adset_profissionais.rb

CAMPAIGN_ID  = '120249261086920764'
LANDING_URL  = 'https://orbinutri.com.br/'
PAGE_ID      = ENV.fetch('META_FB_PAGE_ID')

# Criativos já aprovados da campanha (com contato atualizado)
CREATIVE_VIDEO    = '2128462871360390'
CREATIVE_NUTRI    = '1608244067674957'
CREATIVE_PERSONAL = '1067103735860141'

# R$15/dia — teste comparativo frente ao público amplo (R$40/dia)
BUDGET = 1500

# Targeting: profissionais de fitness — interesses validados via Meta API
TARGETING_PROFISSIONAIS = {
  geo_locations:        { countries: ['BR'] },
  age_min:              22,
  age_max:              50,
  targeting_automation: { advantage_audience: 0 },
  flexible_spec:        [
    {
      interests: [
        # Profissional direto
        { id: '6003288780851', name: 'Profissional de educação física' },
        # Followers de marcas/personalidades de treinadores
        { id: '6003354961656', name: 'Jillian Michaels (personal trainer)' },
        # Audiências sérias de performance (maioria coach ou atleta dedicado)
        { id: '6003037323129', name: 'Crossfit Training' },
        { id: '6003221864665', name: 'Bodybuilding.com' },
        { id: '6003319055018', name: 'International Federation of BodyBuilding & Fitness' }
      ]
    }
  ],
  publisher_platforms: ['facebook', 'instagram'],
  facebook_positions:  ['feed', 'story'],
  instagram_positions: ['stream', 'reels', 'story'],
  device_platforms:    ['mobile']
}.freeze

client = Meta::MarketingApiClient.new

# ── AdSet ─────────────────────────────────────────────────────────────────────
puts "\n🎯 Criando 4º AdSet — Profissionais de Fitness BR..."
adset_res = client.create_adset(
  name:         'Orbi Profissionais Fitness — BR Mobile [Ago/2026]',
  campaign_id:  CAMPAIGN_ID,
  daily_budget: BUDGET,
  targeting:    TARGETING_PROFISSIONAIS,
  status:       'ACTIVE'
)
abort "❌ Erro ao criar AdSet: #{adset_res[:error]}" unless adset_res[:success]
adset_id = adset_res.dig(:data, 'id')
puts "✅ AdSet criado. ID: #{adset_id} (R$#{BUDGET / 100}/dia | ACTIVE)"

# ── 3 Ads — um por criativo ──────────────────────────────────────────────────
puts "\n📢 Criando anúncios no novo AdSet..."
[
  ['Orbi Vídeo — Profissionais BR [Ago/2026]',   CREATIVE_VIDEO],
  ['Orbi Nutrição — Profissionais BR [Ago/2026]', CREATIVE_NUTRI],
  ['Orbi Personal — Profissionais BR [Ago/2026]', CREATIVE_PERSONAL]
].each do |name, creative_id|
  res = client.create_ad(name: name, adset_id: adset_id, creative_id: creative_id, status: 'ACTIVE')
  if res[:success]
    puts "  ✅ #{name} → Ad #{res.dig(:data, 'id')}"
  else
    puts "  ❌ #{name} → #{res[:error]}"
  end
end

# ── Resumo ────────────────────────────────────────────────────────────────────
puts "\n" + '=' * 65
puts '✅ 4º ADSET CRIADO E ATIVO'
puts '=' * 65
puts "  Público:     Profissionais de fitness BR (Educação Física,"
puts "               CrossFit Training, Bodybuilding.com, IFBB)"
puts "  AdSet ID:    #{adset_id}"
puts "  Budget:      R$15/dia"
puts "  Status:      ACTIVE"
puts ""
puts "  Distribuição total da campanha agora:"
puts "    📹 Vídeo — fitness geral:      R$20/dia (36%)"
puts "    🖼️  Nutrição — fitness geral:   R$10/dia (18%)"
puts "    🖼️  Personal — fitness geral:   R$10/dia (18%)"
puts "    🎯 3 ads — profissionais:       R$15/dia (27%)"
puts "    ─────────────────────────────────────────"
puts "    Total:                          R$55/dia"
puts '=' * 65
