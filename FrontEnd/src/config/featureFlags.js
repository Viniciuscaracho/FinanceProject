/**
 * Feature flags de build (Vite).
 *
 * COACHING_ONLY — modo enxuto de produção. Quando ligado (VITE_COACHING_ONLY=true),
 * a interface expõe apenas o fluxo de coaching: recebimento de áudios/mensagens
 * (WhatsApp) → análise entregue ao coach. Todo o restante da plataforma fica
 * oculto no menu e as rotas correspondentes redirecionam para o Coaching.
 * Reverter = desligar a env e rebuildar. Nada é removido.
 */
export const COACHING_ONLY =
  String(import.meta.env.VITE_COACHING_ONLY ?? '').toLowerCase() === 'true'

/**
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
 * Rotas protegidas liberadas no modo coaching. Qualquer path fora desta lista
 * é filtrado das rotas e redirecionado para /coaching.
 *   - /coaching        → dashboard de análise (entregue ao coach)
 *   - /contacts/:id    → perfil do atleta (timeline de coaching)
 *   - /settings        → conexão do WhatsApp (recebimento de áudio/mensagem) + conta
 *   - /profile         → perfil do usuário (coach)
 *   - /admin           → painel do dono do sistema (observabilidade)
 *   - /admin/accounts/:id → detalhe de conta no admin
 */
export const COACHING_ONLY_ROUTES = [
  '/me',
  '/coaching',
  '/contacts/:id',
  '/contacts/:contactId/meal-plans/:planId',
  '/meal-plan-templates',
  '/meal-plan-templates/:templateId',
  '/settings',
  '/profile',
  '/admin',
  '/admin/accounts/:id',
  '/english',
  '/learn',
]

/**
 * PERSONAL_MODE — uso pessoal do próprio usuário.
 * Remove a gestão de múltiplos atletas; a home redireciona direto para o
 * perfil pessoal do usuário (PERSONAL_CONTACT_ID).
 * Ligar: VITE_PERSONAL_MODE=true  VITE_PERSONAL_CONTACT_ID=<id>
 */
export const PERSONAL_MODE =
  String(import.meta.env.VITE_PERSONAL_MODE ?? '').toLowerCase() === 'true'

export const PERSONAL_CONTACT_ID = import.meta.env.VITE_PERSONAL_CONTACT_ID ?? null
