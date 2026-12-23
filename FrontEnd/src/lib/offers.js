// "1.299,90", "1299.90" ou "R$ 10" -> centavos; vazio ou inválido -> null.
export function toCents(text) {
  let value = String(text ?? '').replace(/[R$\s]/g, '')
  if (value.includes(',')) value = value.replace(/\./g, '').replace(',', '.')
  else if (/^\d{1,3}(\.\d{3})+$/.test(value)) value = value.replace(/\./g, '')
  const number = Number(value)
  return value && Number.isFinite(number) && number > 0 ? Math.round(number * 100) : null
}

export const fromCents = (cents) => (cents ? (cents / 100).toFixed(2).replace('.', ',') : '')

// "2026-12-31" -> "31/12" (sem passar por Date, que mudaria o dia pelo fuso).
export const shortDate = (iso) => (iso ? iso.split('-').slice(1).reverse().join('/') : '')
