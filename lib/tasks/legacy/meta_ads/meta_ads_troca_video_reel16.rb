# frozen_string_literal: true
#
# Troca o vídeo dos adsets — pausa ads antigos, sobe reel16_v5_gancho e reativa.
# Uso: bin/rails runner lib/tasks/meta_ads_troca_video_reel16.rb

PAGE_ID      = ENV.fetch('META_FB_PAGE_ID')
LANDING_URL  = 'https://orbinutri.com.br/'
VIDEO_PATH   = '/home/baby/Downloads/reel16_v5_gancho.mp4'
THUMB_PATH   = '/tmp/orbi_reel16_thumb.jpg'

# Ads de vídeo ativos que devem ser pausados
OLD_VIDEO_ADS = [
  '120249261098350764',  # AdSet Vídeo — fitness geral
  '120249262175070764'   # AdSet Profissionais — vídeo
]

# AdSets que devem receber o novo ad de vídeo
ADSETS = {
  'Orbi Reel16 Vídeo — Fitness Geral [Ago/2026]'   => '120249261087020764',
  'Orbi Reel16 Vídeo — Profissionais [Ago/2026]'   => '120249262174530764'
}

client = Meta::MarketingApiClient.new

# ── 1. Pausa ads de vídeo antigos ─────────────────────────────────────────────
puts "\n⏸️  Pausando ads de vídeo antigos..."
OLD_VIDEO_ADS.each do |ad_id|
  res = client.update_ad(ad_id, { status: 'PAUSED' })
  puts res[:success] ? "  ✅ Ad #{ad_id} → PAUSED" : "  ❌ Ad #{ad_id}: #{res[:error]}"
end

# ── 2. Upload do novo vídeo ───────────────────────────────────────────────────
puts "\n🎬 Upload do novo vídeo (#{(File.size(VIDEO_PATH) / 1024.0 / 1024).round(1)} MB)..."
video_res = client.upload_video(file_path: VIDEO_PATH, title: 'Orbi — Reel16 Gancho [Ago/2026]')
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

# ── 4. Cria criativo do novo vídeo ────────────────────────────────────────────
puts "\n🎨 Criando criativo do novo vídeo..."
creative_res = client.create_video_creative(
  name:       'Orbi — Reel16 Gancho + Contato [Ago/2026]',
  page_id:    PAGE_ID,
  video_id:   video_id,
  message:    'Chega de planilha e WhatsApp soltos. O Orbi organiza seus atletas, seus agendamentos e seu financeiro em um só lugar. Teste 30 dias grátis, sem cartão.' \
              "\n📲 Fale conosco: (11) 98150-4864",
  link:       LANDING_URL,
  cta_type:   'LEARN_MORE',
  image_hash: thumb_hash
)
abort "❌ Erro ao criar criativo: #{creative_res[:error]}" unless creative_res[:success]
creative_id = creative_res.dig(:data, 'id')
puts "✅ Criativo criado. ID: #{creative_id}"

# ── 5. Cria novos ads nos adsets de vídeo ────────────────────────────────────
puts "\n📢 Criando novos ads com o reel16..."
new_ad_ids = []
ADSETS.each do |name, adset_id|
  res = client.create_ad(name: name, adset_id: adset_id, creative_id: creative_id, status: 'ACTIVE')
  if res[:success]
    ad_id = res.dig(:data, 'id')
    new_ad_ids << ad_id
    puts "  ✅ #{name} → Ad #{ad_id}"
  else
    puts "  ❌ #{name}: #{res[:error]}"
  end
end

# ── Resumo ────────────────────────────────────────────────────────────────────
puts "\n" + '=' * 65
puts '✅ VÍDEO TROCADO COM SUCESSO'
puts '=' * 65
puts "  Novo vídeo:   #{video_id} (reel16_v5_gancho)"
puts "  Criativo:     #{creative_id}"
puts ""
puts "  Ads pausados: #{OLD_VIDEO_ADS.join(', ')}"
puts "  Novos ads:    #{new_ad_ids.join(', ')}"
puts '=' * 65
