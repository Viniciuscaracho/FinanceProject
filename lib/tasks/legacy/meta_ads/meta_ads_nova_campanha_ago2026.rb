# frozen_string_literal: true
#
# Nova campanha Meta Ads — Agosto 2026
# Uso: bin/rails runner lib/tasks/meta_ads_nova_campanha_ago2026.rb
#
# Fluxo:
#   1. Arquiva campanha anterior
#   2. Cria nova campanha OUTCOME_TRAFFIC
#   3. Cria 3 AdSets com orçamentos diferenciados (vídeo recebe maior investimento)
#   4. Faz upload das 2 imagens e do vídeo
#   5. Cria criativos e anúncios para cada publicação

LANDING_URL     = 'https://orbinutri.com.br'
PAGE_ID         = ENV.fetch('META_FB_PAGE_ID')
OLD_CAMPAIGN_ID = nil  # já arquivada na rodada anterior

IMAGE_NUTRI_PATH    = '/home/baby/Downloads/WhatsApp Image 2026-08-08 at 19.31.20 (1).jpeg'
IMAGE_PERSONAL_PATH = '/home/baby/Downloads/WhatsApp Image 2026-08-08 at 19.31.20.jpeg'
VIDEO_PATH          = '/home/baby/Downloads/WhatsApp Video 2026-08-08 at 19.31.19.mp4'

# Orçamentos diários em centavos — vídeo leva 50% do total (R$40/dia)
BUDGET_VIDEO    = 2000  # R$20/dia
BUDGET_IMAGE_1  = 1000  # R$10/dia
BUDGET_IMAGE_2  = 1000  # R$10/dia

# Recursos já criados na rodada anterior — reutilizar diretamente
EXISTING_NEW_CAMPAIGN_ID = '120249261086920764'
EXISTING_ADSET_VIDEO     = '120249261087020764'
EXISTING_ADSET_NUTRI     = '120249261087240764'
EXISTING_ADSET_PERSONAL  = '120249261087500764'
EXISTING_VIDEO_ID        = '1566391934987818'
THUMB_PATH               = '/tmp/orbi_video_thumb_ago2026.jpg'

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

# ── 1. Arquivar campanha anterior ─────────────────────────────────────────────
if OLD_CAMPAIGN_ID
  puts "\n🗑️  Arquivando campanha anterior #{OLD_CAMPAIGN_ID}..."
  archive_res = client.update_campaign(OLD_CAMPAIGN_ID, { status: 'ARCHIVED' })
  if archive_res[:success]
    puts '✅ Campanha anterior arquivada.'
  else
    puts "⚠️  Não foi possível arquivar: #{archive_res[:error]} — continuando mesmo assim."
  end
else
  puts "\n⏭️  Campanha anterior já foi arquivada na rodada anterior."
end

# ── 2. Conta Instagram vinculada ──────────────────────────────────────────────
puts "\n🔍 Buscando conta Instagram vinculada à Página #{PAGE_ID}..."
ig_account_id = nil
ig_res = client.get_instagram_account(PAGE_ID)
if ig_res[:success]
  ig_account_id = ig_res.dig(:data, 'instagram_business_account', 'id')
  puts "✅ Conta Instagram: #{ig_account_id}"
else
  puts '⚠️  Conta Instagram não localizada — anúncios rodarão via Facebook Page.'
end

# ── 3. Nova campanha ──────────────────────────────────────────────────────────
if EXISTING_NEW_CAMPAIGN_ID
  campaign_id = EXISTING_NEW_CAMPAIGN_ID
  puts "\n⏭️  Reutilizando campanha já criada. ID: #{campaign_id}"
else
  puts "\n🚀 Criando nova campanha..."
  campaign_res = client.create_campaign(name: "Orbi — Treinadores BR [Ago/2026]")
  abort "❌ Erro ao criar campanha: #{campaign_res[:error]}" unless campaign_res[:success]
  campaign_id = campaign_res.dig(:data, 'id')
  puts "✅ Campanha criada. ID: #{campaign_id}"
end

# ── Helper: cria AdSet com targeting padrão ───────────────────────────────────
def create_adset!(client, name:, campaign_id:, daily_budget:)
  res = client.create_adset(
    name:         name,
    campaign_id:  campaign_id,
    daily_budget: daily_budget,
    targeting:    ADSET_TARGETING
  )
  abort "❌ Erro ao criar AdSet '#{name}': #{res[:error]}" unless res[:success]
  id = res.dig(:data, 'id')
  puts "✅ AdSet '#{name}'. ID: #{id} (R$#{daily_budget / 100}/dia)"
  id
end

# ── Helper: extrai image_hash do retorno do upload ────────────────────────────
def extract_image_hash!(res, label)
  abort "❌ Erro no upload de imagem (#{label}): #{res[:error]}" unless res[:success]
  hash = res.dig(:data, 'images')&.values&.first&.dig('hash')
  abort "❌ image_hash não encontrado no retorno (#{label})" unless hash
  hash
end

# ── 4. AdSets ─────────────────────────────────────────────────────────────────
if EXISTING_ADSET_VIDEO
  adset_video    = EXISTING_ADSET_VIDEO
  adset_nutri    = EXISTING_ADSET_NUTRI
  adset_personal = EXISTING_ADSET_PERSONAL
  puts "\n⏭️  Reutilizando AdSets já criados."
  puts "   Vídeo:    #{adset_video}  (R$#{BUDGET_VIDEO / 100}/dia)"
  puts "   Nutrição: #{adset_nutri}  (R$#{BUDGET_IMAGE_1 / 100}/dia)"
  puts "   Personal: #{adset_personal}  (R$#{BUDGET_IMAGE_2 / 100}/dia)"
else
  puts "\n🎯 Criando AdSets..."
  adset_video    = create_adset!(client, name: 'Orbi Vídeo — BR Mobile [Ago/2026]',          campaign_id: campaign_id, daily_budget: BUDGET_VIDEO)
  adset_nutri    = create_adset!(client, name: 'Orbi Imagem Nutrição — BR Mobile [Ago/2026]', campaign_id: campaign_id, daily_budget: BUDGET_IMAGE_1)
  adset_personal = create_adset!(client, name: 'Orbi Imagem Personal — BR Mobile [Ago/2026]', campaign_id: campaign_id, daily_budget: BUDGET_IMAGE_2)
end

# ── 5. Vídeo: upload → criativo → ad ─────────────────────────────────────────
if EXISTING_VIDEO_ID
  video_id = EXISTING_VIDEO_ID
  puts "\n⏭️  Reutilizando vídeo já enviado. ID: #{video_id}"
else
  puts "\n🎬 Fazendo upload do vídeo (#{(File.size(VIDEO_PATH) / 1024.0 / 1024).round(1)} MB)..."
  video_res = client.upload_video(file_path: VIDEO_PATH, title: 'Orbi — Gestão para Treinadores Ago2026')
  abort "❌ Erro no upload do vídeo: #{video_res[:error]}" unless video_res[:success]
  video_id = video_res.dig(:data, 'id')
  puts "✅ Vídeo enviado. ID: #{video_id}"
end

puts "\n🖼️  Upload da miniatura do vídeo..."
thumb_res = client.upload_image(file_path: THUMB_PATH)
abort "❌ Erro no upload da miniatura: #{thumb_res[:error]}" unless thumb_res[:success]
thumb_hash = thumb_res.dig(:data, 'images')&.values&.first&.dig('hash')
abort "❌ image_hash não encontrado na miniatura: #{thumb_res}" unless thumb_hash
puts "✅ Miniatura enviada. hash: #{thumb_hash}"

puts "\n🎨 Criando criativo de vídeo..."
video_creative_res = client.create_video_creative(
  name:       'Orbi — Criativo Vídeo [Ago/2026]',
  page_id:    PAGE_ID,
  video_id:   video_id,
  message:    'Chega de planilha e WhatsApp soltos. O Orbi organiza seus atletas, seus agendamentos e seu financeiro em um só lugar. Teste 30 dias grátis, sem cartão.',
  link:       LANDING_URL,
  cta_type:   'LEARN_MORE',
  image_hash: thumb_hash
)
abort "❌ Erro ao criar criativo de vídeo: #{video_creative_res[:error]}" unless video_creative_res[:success]
video_creative_id = video_creative_res.dig(:data, 'id')
puts "✅ Criativo de vídeo. ID: #{video_creative_id}"

puts "\n📢 Criando anúncio de vídeo..."
ad_video_res = client.create_ad(name: 'Orbi Vídeo — Treinadores BR [Ago/2026]', adset_id: adset_video, creative_id: video_creative_id)
abort "❌ Erro ao criar ad de vídeo: #{ad_video_res[:error]}" unless ad_video_res[:success]
ad_video_id = ad_video_res.dig(:data, 'id')
puts "✅ Ad de vídeo. ID: #{ad_video_id}"

# ── 6. Imagem nutricionista: upload → criativo → ad ──────────────────────────
puts "\n🖼️  Upload da imagem (nutricionista)..."
img_nutri_hash = extract_image_hash!(client.upload_image(file_path: IMAGE_NUTRI_PATH), 'nutricionista')
puts "✅ Imagem nutricionista. hash: #{img_nutri_hash}"

puts "\n🎨 Criando criativo imagem nutricionista..."
creative_nutri_res = client.create_creative(
  name:       'Orbi — Criativo Nutrição [Ago/2026]',
  page_id:    PAGE_ID,
  link:       LANDING_URL,
  message:    'Você tem o conhecimento, só falta o sistema. Mande um áudio depois da consulta e a IA monta o histórico: dieta, evolução e o que cobrar no retorno. Teste 30 dias grátis, sem cartão.',
  cta_type:   'LEARN_MORE',
  image_hash: img_nutri_hash
)
abort "❌ Erro ao criar criativo nutrição: #{creative_nutri_res[:error]}" unless creative_nutri_res[:success]
creative_nutri_id = creative_nutri_res.dig(:data, 'id')
puts "✅ Criativo nutrição. ID: #{creative_nutri_id}"

puts "\n📢 Criando anúncio imagem nutricionista..."
ad_nutri_res = client.create_ad(name: 'Orbi Nutrição — Perdido nas Anotações [Ago/2026]', adset_id: adset_nutri, creative_id: creative_nutri_id)
abort "❌ Erro ao criar ad nutrição: #{ad_nutri_res[:error]}" unless ad_nutri_res[:success]
ad_nutri_id = ad_nutri_res.dig(:data, 'id')
puts "✅ Ad nutrição. ID: #{ad_nutri_id}"

# ── 7. Imagem personal trainer: upload → criativo → ad ───────────────────────
puts "\n🖼️  Upload da imagem (personal trainer)..."
img_personal_hash = extract_image_hash!(client.upload_image(file_path: IMAGE_PERSONAL_PATH), 'personal')
puts "✅ Imagem personal. hash: #{img_personal_hash}"

puts "\n🎨 Criando criativo imagem personal trainer..."
creative_personal_res = client.create_creative(
  name:       'Orbi — Criativo Personal [Ago/2026]',
  page_id:    PAGE_ID,
  link:       LANDING_URL,
  message:    'No Orbi, você dita o treino pelo WhatsApp. A IA organiza o histórico de cada aluno e te avisa quem precisa de atenção hoje. Sem planilha, sem esquecimento. Teste 30 dias grátis, sem cartão.',
  cta_type:   'LEARN_MORE',
  image_hash: img_personal_hash
)
abort "❌ Erro ao criar criativo personal: #{creative_personal_res[:error]}" unless creative_personal_res[:success]
creative_personal_id = creative_personal_res.dig(:data, 'id')
puts "✅ Criativo personal. ID: #{creative_personal_id}"

puts "\n📢 Criando anúncio imagem personal trainer..."
ad_personal_res = client.create_ad(name: 'Orbi Personal — Múltiplos Alunos [Ago/2026]', adset_id: adset_personal, creative_id: creative_personal_id)
abort "❌ Erro ao criar ad personal: #{ad_personal_res[:error]}" unless ad_personal_res[:success]
ad_personal_id = ad_personal_res.dig(:data, 'id')
puts "✅ Ad personal. ID: #{ad_personal_id}"

# ── Resumo ────────────────────────────────────────────────────────────────────
puts "\n" + '=' * 65
puts '✅ NOVA CAMPANHA CRIADA COM SUCESSO (status: PAUSED)'
puts '=' * 65
puts "  Campanha:        #{campaign_id}"
puts ''
puts "  📹 AdSet Vídeo:    #{adset_video}  → R$20/dia  (50%)"
puts "     Ad:            #{ad_video_id}"
puts ''
puts "  🖼️  AdSet Nutrição: #{adset_nutri}  → R$10/dia  (25%)"
puts "     Ad:            #{ad_nutri_id}"
puts ''
puts "  🖼️  AdSet Personal: #{adset_personal}  → R$10/dia  (25%)"
puts "     Ad:            #{ad_personal_id}"
puts ''
puts "  Total diário:    R$40/dia"
puts ''
puts '⚠️  PRÓXIMOS PASSOS:'
puts '  1. Revisar criativos no Gerenciador de Anúncios da Meta'
puts '  2. Ativar a campanha quando aprovar os criativos'
puts '  3. https://business.facebook.com/adsmanager'
puts '=' * 65
