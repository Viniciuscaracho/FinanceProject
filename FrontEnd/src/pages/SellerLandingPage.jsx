import { createElement } from 'react'
import { Helmet } from 'react-helmet-async'
import { ArrowRight, MessageCircle, MessageSquare, Package, ShieldCheck } from 'lucide-react'
import { Link } from 'react-router-dom'

const FEATURES = [
  {
    icon: MessageSquare,
    title: 'Conversas organizadas',
    text: 'Veja mensagens de clientes, acompanhe pendências e revise respostas antes de enviar.',
  },
  {
    icon: MessageCircle,
    title: 'Grupos acompanhados',
    text: 'Entenda rapidamente o que aconteceu nos grupos e identifique mensagens que precisam de atenção.',
  },
  {
    icon: Package,
    title: 'Catálogo em um só lugar',
    text: 'Mantenha informações dos produtos disponíveis para consulta durante o atendimento.',
  },
]

export function SellerLandingPage() {
  return (
    <main className="min-h-screen bg-white text-slate-900">
      <Helmet>
        <title>Orbi Vendas — Atendimento e catálogo em um só lugar</title>
        <meta
          name="description"
          content="Organize conversas, grupos de WhatsApp e catálogo de produtos para acompanhar sua operação de vendas."
        />
      </Helmet>

      <header className="border-b border-slate-200">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4">
          <Link to="/" className="flex items-center gap-2 font-bold text-slate-900 no-underline">
            <img src="/orbi-logo.png" width={30} height={30} alt="" />
            <span>Orbi Vendas</span>
          </Link>
          <Link
            to="/login"
            className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-800 no-underline hover:bg-slate-50"
          >
            Entrar
          </Link>
        </div>
      </header>

      <section className="bg-[#1E2440] px-5 py-16 text-white sm:py-24">
        <div className="mx-auto max-w-6xl">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-emerald-200">Orbi · Área de vendas</p>
          <h1 className="mt-4 max-w-3xl text-4xl font-semibold leading-tight sm:text-5xl">
            Seu atendimento no WhatsApp, mais organizado.
          </h1>
          <p className="mt-5 max-w-2xl text-lg leading-8 text-slate-300">
            Acompanhe conversas privadas e grupos, consulte seu catálogo e mantenha o controle das respostas enviadas.
          </p>
          <Link
            to="/login"
            className="mt-8 inline-flex items-center gap-2 rounded-lg bg-white px-5 py-3 text-sm font-semibold text-slate-900 no-underline hover:bg-slate-100"
          >
            Acessar área de vendas <ArrowRight size={16} />
          </Link>
        </div>
      </section>

      <section className="mx-auto grid max-w-6xl gap-4 px-5 py-12 md:grid-cols-3">
        {FEATURES.map((feature) => (
          <article key={feature.title} className="rounded-xl border border-slate-200 p-5">
            {createElement(feature.icon, { size: 21, className: 'text-[#4C60AA]' })}
            <h2 className="mt-4 text-base font-semibold">{feature.title}</h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">{feature.text}</p>
          </article>
        ))}
      </section>

      <aside className="mx-auto mb-12 flex max-w-6xl gap-3 px-5 text-sm leading-6 text-slate-600">
        <ShieldCheck size={19} className="mt-0.5 shrink-0 text-teal-700" />
        <p>
          Respostas sugeridas devem ser revisadas antes do envio. Para produtos regulados ou sujeitos a prescrição,
          siga as exigências aplicáveis e encaminhe questões clínicas a profissionais habilitados.
        </p>
      </aside>
    </main>
  )
}
