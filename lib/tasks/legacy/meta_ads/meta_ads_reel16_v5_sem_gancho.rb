# frozen_string_literal: true
#
# Sobe o vídeo reel16_v7_sem_gancho como "V5" — novo adset com R$20/dia.
# Uso: bin/rails runner lib/tasks/meta_ads_reel16_v5_sem_gancho.rb

PAGE_ID      = ENV.fetch('META_FB_PAGE_ID')
LANDING_URL  = 'https://orbinutri.com.br/'
VIDEO_PATH   = '/home/baby/Downloads/reel16_v7_sem_gancho.mp4'
THUMB_PATH   = '/tmp/orbi_reel16_v5_thumb.jpg'

# Campanha Agosto 2026 existente
CAMPAIGN_ID  = '120249261086920764'

# AdSet de referência (Fitness Geral — R$20/dia atual)
# Criaremos um NOVO adset exclusivo para o V5.

ADSET_TARGETING = {
  geo_locations:        { countries: ['BR'] },
  age_min:              22,
  age_max:              45,
  targeting_automation: { advantage_audience: 0 },
  flexible_spec:        [
    {
      interests: [
        { id: '6003384248805', name: 'Saúde e boa forma' },
        { id: '6003277229371', name: 'Condicionamento físico' },
        { id: '6004115167424', name: 'Exercício físico' },
        { id: '6003420915231', name: 'Academia' },
        { id: '6003945341360', name: 'Treinamento funcional' }
      ]
    }
  ],
  publisher_platforms: ['facebook', 'instagram'],
  facebook_positions:  ['feed', 'story'],
  instagram_positions: ['stream', 'reels', 'story'],
  device_platforms:    ['mobile']
}.freeze

client = Meta::MarketingApiClient.new

# ── 1. Novo AdSet — R$20/dia ──────────────────────────────────────────────────
puts "\n🎯 Criando AdSet V5 (R$20/dia)..."
adset_res = client.create_adset(
  name:         'Orbi Reel16 V5 — Fitness Geral [Ago/2026]',
  campaign_id:  CAMPAIGN_ID,
  daily_budget: 2000,
  targeting:    ADSET_TARGETING
)
abort "❌ Erro ao criar AdSet: #{adset_res[:error]}" unless adset_res[:success]
adset_id = adset_res.dig(:data, 'id')
puts "✅ AdSet criado. ID: #{adset_id} (R$20/dia)"

# ── 2. Upload do vídeo ────────────────────────────────────────────────────────
puts "\n🎬 Upload do vídeo (#{(File.size(VIDEO_PATH) / 1024.0 / 1024).round(1)} MB)..."
video_res = client.upload_video(file_path: VIDEO_PATH, title: 'Orbi — Reel16 V5 Sem Gancho [Ago/2026]')
abort "❌ Erro no upload do vídeo: #{video_res[:error]}" unless video_res[:success]
video_id = video_res.dig(:data, 'id')
puts "✅ Vídeo enviado. ID: #{video_id}"

# ── 3. Upload da miniatura ────────────────────────────────────────────────────
puts "\n🖼️  Upload da miniatura..."
thumb_res = client.upload_image(file_path: THUMB_PATH)
abort "❌ Erro na miniatura: #{thumb_res[:error]}" unless thumb_res[:success]
thumb_hash = thumb_res.dig(:data, 'images')&.values&.first&.dig('hash')
abort "❌ image_hash não encontrado" unless thumb_hash
puts "✅ Miniatura enviada. hash: #{thumb_hash}"

# ── 4. Criativo de vídeo ──────────────────────────────────────────────────────
puts "\n🎨 Criando criativo V5..."
creative_res = client.create_video_creative(
  name:       'Orbi — Reel16 V5 Sem Gancho [Ago/2026]',
  page_id:    PAGE_ID,
  video_id:   video_id,
  message:    'Chega de perder suas informações de treino e nutrição no ChatGPT. A Orbi organiza tudo — sono, carga, alimentação — num histórico só seu. Teste grátis, sem cartão.',
  link:       LANDING_URL,
  cta_type:   'LEARN_MORE',
  image_hash: thumb_hash
)
abort "❌ Erro ao criar criativo: #{creative_res[:error]}" unless creative_res[:success]
creative_id = creative_res.dig(:data, 'id')
puts "✅ Criativo criado. ID: #{creative_id}"

# ── 5. Anúncio ────────────────────────────────────────────────────────────────
puts "\n📢 Criando anúncio V5..."
ad_res = client.create_ad(
  name:        'Orbi Reel16 V5 — Fitness Geral [Ago/2026]',
  adset_id:    adset_id,
  creative_id: creative_id,
  status:      'PAUSED'
)
abort "❌ Erro ao criar ad: #{ad_res[:error]}" unless ad_res[:success]
ad_id = ad_res.dig(:data, 'id')
puts "✅ Ad criado. ID: #{ad_id}"

# ── Resumo ────────────────────────────────────────────────────────────────────
puts "\n" + '=' * 65
puts '✅ V5 CRIADO COM SUCESSO (status: PAUSED)'
puts '=' * 65
puts "  Vídeo:     #{video_id} (reel16_v7_sem_gancho)"
puts "  Criativo:  #{creative_id}"
puts "  AdSet:     #{adset_id}  → R$20/dia"
puts "  Ad:        #{ad_id}"
puts ''
puts '⚠️  PRÓXIMOS PASSOS:'
puts '  1. Revisar criativo no Gerenciador de Anúncios'
puts '  2. Ativar o ad quando aprovar'
puts '  3. https://business.facebook.com/adsmanager'
puts '=' * 65
