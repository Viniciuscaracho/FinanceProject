import { useQuery } from '@tanstack/react-query'
import { Helmet } from 'react-helmet-async'
import { ArrowRight, Images, MessageCircle, MessageSquare, Package, ShieldCheck } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useAuth } from '@/contexts/AuthContext'
import { apiService } from '@/lib/api'
import { T } from '@/lib/tokens'

const METRICS = [
  {
    key: 'conversations',
    label: 'Conversas privadas',
    description: 'Mensagens privadas recebidas',
    path: '/whatsapp-conversations',
    icon: MessageSquare,
    load: () => apiService.getWhatsappConversations(),
  },
  {
    key: 'groups',
    label: 'Grupos de venda',
    description: 'Grupos identificados no WhatsApp',
    path: '/whatsapp-groups',
    icon: MessageCircle,
    load: () => apiService.getWhatsappGroups(),
  },
  {
    key: 'products',
    label: 'Produtos no catálogo',
    description: 'Itens cadastrados para atendimento',
    path: '/products',
    icon: Package,
    load: () => apiService.getProducts(),
  },
]

function MetricCard({ metric }) {
  const { data, error, isLoading, refetch } = useQuery({
    queryKey: ['seller-dashboard', metric.key],
    queryFn: metric.load,
    retry: false,
    staleTime: 30_000,
  })
  const Icon = metric.icon
  const items = Array.isArray(data) ? data : []
  const unreadCount = items.reduce((total, item) => total + (Number(item.unread_count) || 0), 0)

  return (
    <article className="rounded-2xl border p-5 transition-shadow hover:shadow-md" style={{ background: T.white, borderColor: T.border }}>
      <Link to={metric.path} className="block" style={{ color: 'inherit', textDecoration: 'none' }}>
        <div className="flex items-start justify-between gap-3">
          <div
            className="flex h-10 w-10 items-center justify-center rounded-lg"
            style={{ background: 'rgba(76,96,170,0.10)', color: T.brand }}
          >
            <Icon size={19} />
          </div>
          <ArrowRight size={16} style={{ color: T.muted }} />
        </div>
        <p className="mt-4 text-sm font-semibold" style={{ color: T.text }}>{metric.label}</p>
        <p className="mt-1 text-xs" style={{ color: T.muted }}>{metric.description}</p>
        {isLoading ? (
          <p className="mt-3 text-2xl font-semibold" style={{ color: T.muted }}>—</p>
        ) : !error ? (
          <p className="mt-3 text-2xl font-semibold" style={{ color: T.text }}>
            {items.length.toLocaleString('pt-BR')}
            {metric.key !== 'products' && (
              <span className="ml-2 text-xs font-medium" style={{ color: T.muted }}>
                {unreadCount.toLocaleString('pt-BR')} sem ler
              </span>
            )}
          </p>
        ) : null}
      </Link>
      {error && (
        <div className="mt-3">
          <p role="alert" className="text-xs" style={{ color: '#B91C1C' }}>
            Não foi possível carregar: {error.message}
          </p>
          <button
            type="button"
            className="mt-1 text-xs font-semibold underline"
            style={{ color: T.brand }}
            onClick={() => refetch()}
          >
            Tentar novamente
          </button>
        </div>
      )}
    </article>
  )
}

export function SellerDashboard() {
  const { user } = useAuth()
  const firstName = user?.name?.trim().split(/\s+/)[0]

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-4 sm:p-6">
      <Helmet>
        <title>Orbi Vendas — Painel da operação</title>
      </Helmet>
      <header>
        <p className="text-sm font-medium" style={{ color: T.brand }}>Orbi · Área de vendas</p>
        <h1 className="mt-1 text-2xl font-semibold" style={{ color: T.text }}>
          {firstName ? `Olá, ${firstName}` : 'Sua operação de vendas'}
        </h1>
        <p className="mt-1 text-sm" style={{ color: T.muted }}>
          Conversas, grupos e catálogo reunidos para você acompanhar o atendimento.
        </p>
      </header>

      <Link
        to="/creatives"
        className="flex flex-col gap-4 rounded-2xl p-5 transition-shadow hover:shadow-md sm:flex-row sm:items-center sm:p-6"
        style={{ background: T.brand, color: '#fff', textDecoration: 'none' }}
      >
        <div className="flex flex-1 items-center gap-4">
          <div
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl"
            style={{ background: 'rgba(255,255,255,0.16)' }}
          >
            <Images size={24} />
          </div>
          <div>
            <h2 className="font-semibold" style={{ color: '#fff', fontSize: '1.25rem', lineHeight: 1.3 }}>Criativos</h2>
            <p className="mt-1 text-sm" style={{ color: '#E4E8F7' }}>
              Envie suas imagens de divulgação: a IA lê os produtos e preços para o catálogo.
            </p>
          </div>
        </div>
        <span
          className="inline-flex items-center justify-center gap-2 rounded-lg px-4 py-3 text-sm font-semibold"
          style={{ background: '#fff', color: '#1E2440' }}
        >
          Adicionar imagens <ArrowRight size={15} />
        </span>
      </Link>

      <section aria-label="Resumo da operação" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {METRICS.map((metric) => <MetricCard key={metric.key} metric={metric} />)}
      </section>

      <section className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        <div className="rounded-2xl p-5 sm:p-6" style={{ background: '#1E2440', color: '#fff' }}>
          <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: '#9FE0C9' }}>
            Atendimento
          </p>
          <h2 className="mt-2 font-semibold" style={{ color: '#fff', fontSize: '1.5rem', lineHeight: 1.25 }}>Não perca uma conversa no WhatsApp</h2>
          <p className="mt-2 max-w-xl text-sm" style={{ color: '#CFD4EA' }}>
            Revise mensagens privadas e grupos, confira os rascunhos e decida o que será enviado.
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <Link
              to="/whatsapp-conversations"
              className="inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold"
              style={{ background: '#fff', color: '#1E2440', textDecoration: 'none' }}
            >
              Abrir conversas <ArrowRight size={15} />
            </Link>
            <Link
              to="/settings"
              className="inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold"
              style={{ background: 'rgba(255,255,255,0.12)', color: '#fff', textDecoration: 'none' }}
            >
              Configurar WhatsApp
            </Link>
          </div>
        </div>

        <aside
          className="rounded-2xl border p-5"
          style={{ background: T.white, borderColor: T.border }}
        >
          <div className="flex items-center gap-2">
            <ShieldCheck size={18} style={{ color: '#0F766E' }} />
            <h2 className="font-semibold" style={{ color: T.text, fontSize: '1rem', lineHeight: 1.4 }}>Atendimento responsável</h2>
          </div>
          <p className="mt-3 text-sm leading-6" style={{ color: T.muted }}>
            Revise toda resposta antes de enviar. Para produtos sujeitos a prescrição, confirme a documentação
            exigida e encaminhe dúvidas clínicas a um profissional habilitado.
          </p>
        </aside>
      </section>
    </div>
  )
}
