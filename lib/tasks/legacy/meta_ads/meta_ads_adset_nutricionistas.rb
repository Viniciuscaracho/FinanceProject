# frozen_string_literal: true
#
# AdSet dedicado — Nutricionistas BR
# Uso: bin/rails runner lib/tasks/meta_ads_adset_nutricionistas.rb

CAMPAIGN_ID     = '120249261086920764'
CREATIVE_NUTRI  = '1608244067674957'
BUDGET          = 1000  # R$10/dia

# Interesses validados via Meta API — foco em nutrição profissional/científica
TARGETING_NUTRICIONISTAS = {
  geo_locations:        { countries: ['BR'] },
  age_min:              22,
  age_max:              50,
  targeting_automation: { advantage_audience: 0 },
  flexible_spec:        [
    {
      interests: [
        # Núcleo profissional / científico
        { id: '6002933862573', name: 'Nutrição humana (ciência)' },
        # Profissional de saúde (educação física + saúde — amplia alcance profissional)
        { id: '6003288780851', name: 'Profissional de educação física' },
        # Audiência health-conscious que inclui profissionais de nutrição
        { id: '6003382102565', name: 'Alimentação saudável (cuidados pessoais)' }
      ]
    }
  ],
  publisher_platforms: ['facebook', 'instagram'],
  facebook_positions:  ['feed', 'story'],
  instagram_positions: ['stream', 'reels', 'story'],
  device_platforms:    ['mobile']
}.freeze

client = Meta::MarketingApiClient.new

puts "\n🥗 Criando AdSet — Nutricionistas BR..."
adset_res = client.create_adset(
  name:         'Orbi Nutricionistas — BR Mobile [Ago/2026]',
  campaign_id:  CAMPAIGN_ID,
  daily_budget: BUDGET,
  targeting:    TARGETING_NUTRICIONISTAS,
  status:       'ACTIVE'
)
abort "❌ Erro ao criar AdSet: #{adset_res[:error]}" unless adset_res[:success]
adset_id = adset_res.dig(:data, 'id')
puts "✅ AdSet criado. ID: #{adset_id} (R$#{BUDGET / 100}/dia | ACTIVE)"

puts "\n📢 Criando anúncio com criativo da nutricionista..."
ad_res = client.create_ad(
  name:        'Orbi Nutrição — Nutricionistas BR [Ago/2026]',
  adset_id:    adset_id,
  creative_id: CREATIVE_NUTRI,
  status:      'ACTIVE'
)
abort "❌ Erro ao criar ad: #{ad_res[:error]}" unless ad_res[:success]
ad_id = ad_res.dig(:data, 'id')
puts "✅ Ad criado. ID: #{ad_id}"

puts "\n" + '=' * 65
puts '✅ ADSET NUTRICIONISTAS CRIADO E ATIVO'
puts '=' * 65
puts "  AdSet ID:  #{adset_id}"
puts "  Ad ID:     #{ad_id}"
puts "  Criativo:  #{CREATIVE_NUTRI} (\"Perdido nas anotações?\")"
puts "  Público:   Nutrição humana (ciência) + Profissional de"
puts "             educação física + Alimentação saudável — BR 22-50"
puts "  Budget:    R$10/dia | ACTIVE"
puts ""
puts "  Distribuição total da campanha:"
puts "    📹 Vídeo — fitness geral:          R$20/dia"
puts "    🖼️  Nutrição — fitness geral:       R$10/dia"
puts "    🖼️  Personal — fitness geral:       R$10/dia"
puts "    🎯 3 ads — profissionais fitness:   R$15/dia"
puts "    🥗 Nutrição — nutricionistas:       R$10/dia  ← novo"
puts "    ───────────────────────────────────────────"
puts "    Total:                              R$65/dia"
puts '=' * 65
