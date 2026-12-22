/**
 * Feature flags de build (Vite).
 *
 * SELLER_MODE — experiência principal de vendas. Ativa por padrão; defina
 * VITE_SELLER_MODE=false para voltar à navegação profissional legada.
 */
export const SELLER_MODE =
  String(import.meta.env.VITE_SELLER_MODE ?? 'true').toLowerCase() === 'true'

/**
 * Prévia local sem autenticação: disponível apenas no Vite dev em loopback.
 * Builds de produção sempre usam autenticação real.
 */
export const DEV_AUTH_BYPASS =
  import.meta.env.DEV &&
  typeof window !== 'undefined' &&
  ['localhost', '127.0.0.1', '::1'].includes(window.location.hostname)

/**
 * PERSONAL_MODE — uso pessoal do próprio usuário.
 * Remove a gestão de múltiplos atletas; a home redireciona direto para o
 * perfil pessoal do usuário (PERSONAL_CONTACT_ID).
 * Ligar: VITE_PERSONAL_MODE=true  VITE_PERSONAL_CONTACT_ID=<id>
 */
export const PERSONAL_MODE =
  String(import.meta.env.VITE_PERSONAL_MODE ?? '').toLowerCase() === 'true'

export const PERSONAL_CONTACT_ID = import.meta.env.VITE_PERSONAL_CONTACT_ID ?? null
