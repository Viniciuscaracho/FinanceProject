import { createElement } from 'react'
import { Helmet } from 'react-helmet-async'
import { ArrowRight, MessageCircle, MessageSquare, Package, ShieldCheck, Zap, BarChart3 } from 'lucide-react'
import { Link } from 'react-router-dom'

const FEATURES = [
  {
    icon: MessageSquare,
    color: '#6366F1',
    glow: 'rgba(99,102,241,0.15)',
    title: 'Conversas organizadas',
    text: 'Veja mensagens de clientes, acompanhe pendências e revise respostas antes de enviar.',
  },
  {
    icon: MessageCircle,
    color: '#10B981',
    glow: 'rgba(16,185,129,0.15)',
    title: 'Grupos acompanhados',
    text: 'Entenda rapidamente o que aconteceu nos grupos e identifique o que precisa de atenção.',
  },
  {
    icon: Package,
    color: '#F59E0B',
    glow: 'rgba(245,158,11,0.15)',
    title: 'Catálogo em um só lugar',
    text: 'Mantenha informações dos produtos disponíveis para consulta rápida durante o atendimento.',
  },
  {
    icon: Zap,
    color: '#EC4899',
    glow: 'rgba(236,72,153,0.15)',
    title: 'Respostas ágeis',
    text: 'Sugestões contextuais para acelerar seu atendimento sem abrir mão da revisão.',
  },
  {
    icon: BarChart3,
    color: '#3B82F6',
    glow: 'rgba(59,130,246,0.15)',
    title: 'Visão financeira',
    text: 'Acompanhe transações, comissões e relatórios de desempenho em tempo real.',
  },
  {
    icon: ShieldCheck,
    color: '#14B8A6',
    glow: 'rgba(20,184,166,0.15)',
    title: 'Acesso seguro',
    text: 'Login com Google, sessão controlada e dados protegidos em cada interação.',
  },
]

const STATS = [
  { value: '3x', label: 'mais rápido no atendimento' },
  { value: '100%', label: 'via WhatsApp Web' },
  { value: 'Zero', label: 'instalação necessária' },
]

export function SellerLandingPage() {
  return (
    <main style={{ minHeight: '100vh', background: '#0B0D14', color: '#E2E8F0', fontFamily: 'system-ui, -apple-system, sans-serif' }}>
      <Helmet>
        <title>Orbi Vendas — Atendimento e catálogo em um só lugar</title>
        <meta name="description" content="Organize conversas, grupos de WhatsApp e catálogo de produtos para acompanhar sua operação de vendas." />
      </Helmet>

      {/* Header */}
      <header style={{ borderBottom: '1px solid rgba(255,255,255,0.08)', position: 'sticky', top: 0, zIndex: 50, background: 'rgba(11,13,20,0.85)', backdropFilter: 'blur(12px)' }}>
        <div style={{ maxWidth: 1100, margin: '0 auto', display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '14px 24px' }}>
          <Link to="/" style={{ display: 'flex', alignItems: 'center', gap: 10, textDecoration: 'none', color: '#fff', fontWeight: 700, fontSize: 16 }}>
            <img src="/orbi-logo.png" width={28} height={28} alt="" style={{ borderRadius: 6 }} />
            <span>Orbi <span style={{ color: '#F59E0B' }}>Vendas</span></span>
          </Link>
          <Link
            to="/login"
            style={{ background: 'rgba(255,255,255,0.08)', border: '1px solid rgba(255,255,255,0.12)', borderRadius: 8, padding: '8px 18px', fontSize: 13, fontWeight: 600, color: '#E2E8F0', textDecoration: 'none', transition: 'background 0.15s' }}
            onMouseEnter={e => e.currentTarget.style.background = 'rgba(255,255,255,0.14)'}
            onMouseLeave={e => e.currentTarget.style.background = 'rgba(255,255,255,0.08)'}
          >
            Entrar
          </Link>
        </div>
      </header>

      {/* Hero */}
      <section style={{ position: 'relative', overflow: 'hidden', padding: '96px 24px 80px' }}>
        {/* Gradient glows */}
        <div style={{ position: 'absolute', top: -120, left: '50%', transform: 'translateX(-60%)', width: 700, height: 500, background: 'radial-gradient(ellipse, rgba(99,102,241,0.18) 0%, transparent 70%)', pointerEvents: 'none' }} />
        <div style={{ position: 'absolute', top: 60, right: '10%', width: 400, height: 400, background: 'radial-gradient(ellipse, rgba(245,158,11,0.12) 0%, transparent 70%)', pointerEvents: 'none' }} />
        {/* Dot grid */}
        <div style={{ position: 'absolute', inset: 0, backgroundImage: 'radial-gradient(rgba(255,255,255,0.06) 1px, transparent 1px)', backgroundSize: '28px 28px', pointerEvents: 'none' }} />

        <div style={{ maxWidth: 1100, margin: '0 auto', position: 'relative' }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, background: 'rgba(245,158,11,0.12)', border: '1px solid rgba(245,158,11,0.3)', borderRadius: 100, padding: '4px 14px', fontSize: 11, fontWeight: 700, letterSpacing: '0.12em', textTransform: 'uppercase', color: '#FCD34D', marginBottom: 28 }}>
            <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#F59E0B', display: 'inline-block' }} />
            Orbi · Área de vendas
          </span>

          <h1 style={{ fontSize: 'clamp(2.2rem, 5vw, 3.8rem)', fontWeight: 800, lineHeight: 1.08, letterSpacing: '-0.03em', margin: 0, color: '#fff' }}>
            Seu atendimento no<br />
            <span style={{ background: 'linear-gradient(135deg, #6366F1 0%, #8B5CF6 40%, #F59E0B 100%)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', backgroundClip: 'text' }}>
              WhatsApp, organizado.
            </span>
          </h1>

          <p style={{ marginTop: 24, fontSize: 17, lineHeight: 1.75, color: '#94A3B8', maxWidth: 540 }}>
            Acompanhe conversas, grupos e catálogo de produtos em um único painel. Menos troca de tela, mais foco em vender.
          </p>

          <div style={{ marginTop: 36, display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
            <Link
              to="/login"
              style={{ display: 'inline-flex', alignItems: 'center', gap: 8, background: 'linear-gradient(135deg, #6366F1, #8B5CF6)', borderRadius: 10, padding: '12px 24px', fontSize: 14, fontWeight: 700, color: '#fff', textDecoration: 'none', boxShadow: '0 0 24px rgba(99,102,241,0.4)', transition: 'opacity 0.15s' }}
              onMouseEnter={e => e.currentTarget.style.opacity = '0.88'}
              onMouseLeave={e => e.currentTarget.style.opacity = '1'}
            >
              Acessar área de vendas <ArrowRight size={15} />
            </Link>
            <span style={{ fontSize: 12, color: '#475569' }}>Login com Google · Acesso imediato</span>
          </div>
        </div>
      </section>

      {/* Stats bar */}
      <div style={{ borderTop: '1px solid rgba(255,255,255,0.07)', borderBottom: '1px solid rgba(255,255,255,0.07)', background: 'rgba(255,255,255,0.025)', padding: '24px' }}>
        <div style={{ maxWidth: 1100, margin: '0 auto', display: 'flex', gap: 0, justifyContent: 'center' }}>
          {STATS.map((stat, i) => (
            <div key={stat.label} style={{ flex: 1, textAlign: 'center', borderRight: i < STATS.length - 1 ? '1px solid rgba(255,255,255,0.08)' : 'none', padding: '0 24px' }}>
              <div style={{ fontSize: 28, fontWeight: 800, color: '#fff', letterSpacing: '-0.02em' }}>{stat.value}</div>
              <div style={{ fontSize: 12, color: '#64748B', marginTop: 4 }}>{stat.label}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Features grid */}
      <section style={{ maxWidth: 1100, margin: '0 auto', padding: '72px 24px' }}>
        <p style={{ fontSize: 11, fontWeight: 700, letterSpacing: '0.14em', textTransform: 'uppercase', color: '#6366F1', marginBottom: 16 }}>Funcionalidades</p>
        <h2 style={{ fontSize: 'clamp(1.6rem, 3vw, 2.2rem)', fontWeight: 800, letterSpacing: '-0.02em', color: '#fff', margin: '0 0 56px' }}>
          Tudo que você precisa para vender melhor
        </h2>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 16 }}>
          {FEATURES.map((feature) => (
            <article
              key={feature.title}
              style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 16, padding: '28px', position: 'relative', overflow: 'hidden', transition: 'border-color 0.2s, transform 0.2s' }}
              onMouseEnter={e => { e.currentTarget.style.borderColor = 'rgba(255,255,255,0.18)'; e.currentTarget.style.transform = 'translateY(-2px)' }}
              onMouseLeave={e => { e.currentTarget.style.borderColor = 'rgba(255,255,255,0.08)'; e.currentTarget.style.transform = 'translateY(0)' }}
            >
              {/* glow */}
              <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 1, background: `linear-gradient(90deg, transparent, ${feature.color}44, transparent)` }} />
              <div style={{ width: 42, height: 42, borderRadius: 10, background: feature.glow, border: `1px solid ${feature.color}30`, display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 20 }}>
                {createElement(feature.icon, { size: 20, color: feature.color })}
              </div>
              <h3 style={{ fontSize: 15, fontWeight: 700, color: '#F1F5F9', margin: '0 0 10px' }}>{feature.title}</h3>
              <p style={{ fontSize: 13, lineHeight: 1.75, color: '#64748B', margin: 0 }}>{feature.text}</p>
            </article>
          ))}
        </div>
      </section>

      {/* CTA section */}
      <section style={{ position: 'relative', overflow: 'hidden', margin: '0 24px 80px', maxWidth: 1100, marginLeft: 'auto', marginRight: 'auto' }}>
        <div style={{ background: 'linear-gradient(135deg, rgba(99,102,241,0.15) 0%, rgba(139,92,246,0.1) 50%, rgba(245,158,11,0.1) 100%)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 20, padding: '56px 48px', textAlign: 'center', position: 'relative', overflow: 'hidden' }}>
          <div style={{ position: 'absolute', inset: 0, backgroundImage: 'radial-gradient(rgba(255,255,255,0.04) 1px, transparent 1px)', backgroundSize: '20px 20px', pointerEvents: 'none' }} />
          <p style={{ fontSize: 11, fontWeight: 700, letterSpacing: '0.14em', textTransform: 'uppercase', color: '#FCD34D', marginBottom: 16 }}>Comece agora</p>
          <h2 style={{ fontSize: 'clamp(1.6rem, 3vw, 2.2rem)', fontWeight: 800, letterSpacing: '-0.02em', color: '#fff', margin: '0 0 16px' }}>
            Pronto para organizar suas vendas?
          </h2>
          <p style={{ fontSize: 15, color: '#94A3B8', maxWidth: 400, margin: '0 auto 32px' }}>
            Faça login com sua conta Google e acesse o painel imediatamente.
          </p>
          <Link
            to="/login"
            style={{ display: 'inline-flex', alignItems: 'center', gap: 8, background: 'linear-gradient(135deg, #F59E0B, #FBBF24)', borderRadius: 10, padding: '13px 28px', fontSize: 14, fontWeight: 700, color: '#0B0D14', textDecoration: 'none', boxShadow: '0 0 32px rgba(245,158,11,0.3)', transition: 'opacity 0.15s' }}
            onMouseEnter={e => e.currentTarget.style.opacity = '0.88'}
            onMouseLeave={e => e.currentTarget.style.opacity = '1'}
          >
            Acessar área de vendas <ArrowRight size={15} />
          </Link>
        </div>
      </section>

      {/* Footer */}
      <footer style={{ borderTop: '1px solid rgba(255,255,255,0.07)', padding: '24px', textAlign: 'center' }}>
        <p style={{ fontSize: 12, color: '#334155', margin: 0 }}>
          © {new Date().getFullYear()} Orbi · Respostas sugeridas devem ser revisadas antes do envio.
        </p>
      </footer>
    </main>
  )
}
