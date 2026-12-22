export const brl = (cents) => ((cents || 0) / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

export const waLink = (phone, text) => `https://wa.me/${String(phone || '').replace(/\D/g, '')}?text=${encodeURIComponent(text)}`

export const cardTerms = (installments) => `Cartão de crédito via link de pagamento, ${
  installments > 1 ? `parcelamento em até ${installments} vezes` : 'somente à vista'
}. Taxa por conta do cliente.`
