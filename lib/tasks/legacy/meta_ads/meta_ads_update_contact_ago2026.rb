# frozen_string_literal: true
#
# Atualiza criativos da campanha Ago/2026 com número de contato e link correto.
# Uso: bin/rails runner lib/tasks/meta_ads_update_contact_ago2026.rb

LANDING_URL = 'https://orbinutri.com.br/'
PAGE_ID     = ENV.fetch('META_FB_PAGE_ID')
WHATSAPP    = '(11) 98150-4864'

# Ads da campanha Ago/2026 que precisam de novos criativos
AD_VIDEO    = '120249261098350764'
AD_NUTRI    = '120249261098930764'
AD_PERSONAL = '120249261099610764'

# IDs dos criativos originais (para referência de vídeo e image_hash)
VIDEO_ID         = '1566391934987818'
THUMB_HASH       = '817fb8fd06852c811cf29c70c94d1365'
IMAGE_NUTRI_HASH = 'a6143bd1294916f1216b78284f1deb3e'
IMAGE_PERS_HASH  = 'f4db47794a74fab9a0e7b6f8b15a0e87'

CONTACT_LINE = "\n📲 Fale conosco: #{WHATSAPP}"

client = Meta::MarketingApiClient.new

# ── Criativo de vídeo ─────────────────────────────────────────────────────────
puts "\n🎨 Criando novo criativo de vídeo com contato..."
video_creative_res = client.create_video_creative(
  name:       'Orbi — Criativo Vídeo + Contato [Ago/2026]',
  page_id:    PAGE_ID,
  video_id:   VIDEO_ID,
  message:    "Chega de planilha e WhatsApp soltos. O Orbi organiza seus atletas, seus agendamentos e seu financeiro em um só lugar. Teste 30 dias grátis, sem cartão.#{CONTACT_LINE}",
  link:       LANDING_URL,
  cta_type:   'LEARN_MORE',
  image_hash: THUMB_HASH
)
abort "❌ Erro criativo vídeo: #{video_creative_res[:error]}" unless video_creative_res[:success]
video_creative_id = video_creative_res.dig(:data, 'id')
puts "✅ Criativo vídeo. ID: #{video_creative_id}"

puts "\n🔄 Atualizando ad de vídeo..."
res = client.update_ad(AD_VIDEO, { creative_id: video_creative_id })
abort "❌ Erro update ad vídeo: #{res[:error]}" unless res[:success]
puts "✅ Ad de vídeo atualizado."

# ── Criativo imagem nutricionista ─────────────────────────────────────────────
puts "\n🎨 Criando novo criativo (nutricionista) com contato..."
creative_nutri_res = client.create_creative(
  name:       'Orbi — Criativo Nutrição + Contato [Ago/2026]',
  page_id:    PAGE_ID,
  link:       LANDING_URL,
  message:    "Você tem o conhecimento, só falta o sistema. Mande um áudio depois da consulta e a IA monta o histórico: dieta, evolução e o que cobrar no retorno. Teste 30 dias grátis, sem cartão.#{CONTACT_LINE}",
  cta_type:   'LEARN_MORE',
  image_hash: IMAGE_NUTRI_HASH
)
abort "❌ Erro criativo nutrição: #{creative_nutri_res[:error]}" unless creative_nutri_res[:success]
creative_nutri_id = creative_nutri_res.dig(:data, 'id')
puts "✅ Criativo nutrição. ID: #{creative_nutri_id}"

puts "\n🔄 Atualizando ad nutricionista..."
res = client.update_ad(AD_NUTRI, { creative_id: creative_nutri_id })
abort "❌ Erro update ad nutrição: #{res[:error]}" unless res[:success]
puts "✅ Ad nutricionista atualizado."

# ── Criativo imagem personal trainer ─────────────────────────────────────────
puts "\n🎨 Criando novo criativo (personal) com contato..."
creative_personal_res = client.create_creative(
  name:       'Orbi — Criativo Personal + Contato [Ago/2026]',
  page_id:    PAGE_ID,
  link:       LANDING_URL,
  message:    "No Orbi, você dita o treino pelo WhatsApp. A IA organiza o histórico de cada aluno e te avisa quem precisa de atenção hoje. Sem planilha, sem esquecimento. Teste 30 dias grátis, sem cartão.#{CONTACT_LINE}",
  cta_type:   'LEARN_MORE',
  image_hash: IMAGE_PERS_HASH
)
abort "❌ Erro criativo personal: #{creative_personal_res[:error]}" unless creative_personal_res[:success]
creative_personal_id = creative_personal_res.dig(:data, 'id')
puts "✅ Criativo personal. ID: #{creative_personal_id}"

puts "\n🔄 Atualizando ad personal..."
res = client.update_ad(AD_PERSONAL, { creative_id: creative_personal_id })
abort "❌ Erro update ad personal: #{res[:error]}" unless res[:success]
puts "✅ Ad personal atualizado."

# ── Resumo ────────────────────────────────────────────────────────────────────
puts "\n" + '=' * 65
puts '✅ CRIATIVOS ATUALIZADOS COM SUCESSO'
puts '=' * 65
puts "  Link destino: #{LANDING_URL}"
puts "  Contato:      #{WHATSAPP}"
puts ''
puts "  📹 Ad Vídeo:    #{AD_VIDEO}  → criativo #{video_creative_id}"
puts "  🖼️  Ad Nutrição: #{AD_NUTRI}  → criativo #{creative_nutri_id}"
puts "  🖼️  Ad Personal: #{AD_PERSONAL}  → criativo #{creative_personal_id}"
puts '=' * 65
