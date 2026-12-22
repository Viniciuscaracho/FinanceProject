import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Loader2, MessageCircle, Minus, Package, Plus } from 'lucide-react'
import { toast } from 'sonner'
import { apiService } from '@/lib/api'
import { brl, waLink } from '@/lib/money'

/* Loja por link: a cliente escolhe, informa nome e WhatsApp e segue para o
 * pagamento. Página pública, sem login. */

const MAX_QUANTITY = 20
const input = 'w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-base text-slate-900'

export function PublicStore() {
  const { slug } = useParams()
  const navigate = useNavigate()
  const [store, setStore] = useState(null)
  const [error, setError] = useState(null)
  const [cart, setCart] = useState({})
  const [form, setForm] = useState({ name: '', phone: '', note: '' })
  const [sending, setSending] = useState(false)

  useEffect(() => {
    apiService.getPublicStore(slug).then(setStore).catch((e) => setError(e.message))
  }, [slug])

  if (error) return <p className="p-10 text-center text-slate-600">{error}</p>
  if (!store) return <div className="flex justify-center p-16"><Loader2 className="animate-spin text-slate-500" /></div>

  const setQuantity = (id, quantity) => setCart((c) => ({ ...c, [id]: Math.max(0, Math.min(MAX_QUANTITY, quantity)) }))
  const chosen = store.products.filter((p) => cart[p.id] > 0)
  const total = chosen.reduce((sum, p) => sum + p.price_cents * cart[p.id], 0)

  const submit = async (e) => {
    e.preventDefault()
    setSending(true)
    try {
      const order = await apiService.createPublicOrder(slug, {
        ...form, items: chosen.map((p) => ({ product_id: p.id, quantity: cart[p.id] })),
      })
      navigate(`/loja/${slug}/pedido/${order.token}`)
    } catch (err) {
      toast.error(err.message)
    } finally {
      setSending(false)
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <main className="mx-auto max-w-2xl space-y-4 p-4 pb-12">
        <header className="space-y-2 pt-4">
          <h1 className="text-2xl font-bold">{store.title}</h1>
          {store.description && <p className="whitespace-pre-line text-slate-600">{store.description}</p>}
          <a className="inline-flex items-center gap-2 text-sm font-semibold text-emerald-700" target="_blank" rel="noreferrer"
             href={waLink(store.whatsapp_phone, `Oi! Estou na loja ${store.title} e tenho uma dúvida.`)}>
            <MessageCircle size={16} /> Tirar dúvida no WhatsApp
          </a>
        </header>

        {store.products.length === 0 && <p className="py-8 text-center text-slate-500">Nenhum produto disponível no momento.</p>}

        <ul className="space-y-3">
          {store.products.map((p) => (
            <li key={p.id} className="flex gap-3 rounded-xl border border-slate-200 bg-white p-3">
              <div className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-slate-100">
                {p.image_url
                  ? <img src={p.image_url} alt={p.name} className="h-full w-full object-cover" loading="lazy" />
                  : <Package className="text-slate-400" />}
              </div>
              <div className="min-w-0 flex-1">
                <h2 className="!text-base font-semibold">{p.name}</h2>
                {p.description && <p className="whitespace-pre-line text-sm text-slate-600">{p.description}</p>}
                <p className="mt-1 font-bold">{brl(p.price_cents)}</p>
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                  <a className="text-sm font-medium text-emerald-700 underline" target="_blank" rel="noreferrer"
                     href={waLink(store.whatsapp_phone, `Oi! Tenho uma dúvida sobre: ${p.name}`)}>
                    Perguntar
                  </a>
                  {p.sold_out ? (
                    <span className="text-sm font-semibold text-slate-500">Esgotado</span>
                  ) : cart[p.id] > 0 ? (
                    <div className="flex items-center gap-3">
                      <button type="button" aria-label={`Tirar um ${p.name}`} className="rounded-lg border border-slate-300 p-2"
                              onClick={() => setQuantity(p.id, cart[p.id] - 1)}><Minus size={16} /></button>
                      <span className="w-5 text-center font-semibold">{cart[p.id]}</span>
                      <button type="button" aria-label={`Mais um ${p.name}`} className="rounded-lg border border-slate-300 p-2"
                              onClick={() => setQuantity(p.id, cart[p.id] + 1)}><Plus size={16} /></button>
                    </div>
                  ) : (
                    <button type="button" className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white"
                            onClick={() => setQuantity(p.id, 1)}>Adicionar</button>
                  )}
                </div>
              </div>
            </li>
          ))}
        </ul>

        {store.faqs.length > 0 && (
          <section className="space-y-2">
            <h2 className="!text-base font-bold">Dúvidas frequentes</h2>
            {store.faqs.map((f) => (
              <details key={f.id} className="rounded-xl border border-slate-200 bg-white p-3">
                <summary className="cursor-pointer font-semibold">{f.title}</summary>
                {f.body && <p className="mt-2 whitespace-pre-line text-sm text-slate-600">{f.body}</p>}
                {f.image_url && <img src={f.image_url} alt={f.title} className="mt-2 max-w-full rounded-lg" loading="lazy" />}
              </details>
            ))}
          </section>
        )}

        {chosen.length > 0 && (
          <form onSubmit={submit} className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
            <h2 className="!text-base font-bold">Seu pedido</h2>
            {chosen.map((p) => (
              <div key={p.id} className="flex justify-between gap-3 text-sm">
                <span>{cart[p.id]}x {p.name}</span><span>{brl(p.price_cents * cart[p.id])}</span>
              </div>
            ))}
            <div className="flex justify-between border-t border-slate-200 pt-2 font-bold"><span>Total</span><span>{brl(total)}</span></div>
            <input className={input} required maxLength={80} autoComplete="name" placeholder="Seu nome"
                   value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            <input className={input} required type="tel" autoComplete="tel" placeholder="Seu WhatsApp com DDD"
                   value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            <textarea className={input} maxLength={500} rows={2} placeholder="Observação (cor, tamanho, entrega…)"
                      value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} />
            <button type="submit" disabled={sending} className="w-full rounded-lg bg-emerald-700 py-3 font-bold text-white disabled:opacity-60">
              {sending ? 'Enviando…' : 'Ir para o pagamento'}
            </button>
          </form>
        )}
      </main>
    </div>
  )
}
