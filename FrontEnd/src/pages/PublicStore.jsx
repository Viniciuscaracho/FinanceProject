import { shortDate } from '@/lib/offers'
import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import * as Dialog from '@radix-ui/react-dialog'
import { ChevronDown, Loader2, MessageCircle, Minus, Package, Plus, Search, ShoppingBag, X } from 'lucide-react'
import { toast } from 'sonner'
import { apiService } from '@/lib/api'
import { brl, cardTerms, waLink } from '@/lib/money'

/* Loja por link, no formato de cardápio de aplicativo: lista de produtos,
 * detalhe em painel e sacola fixa no rodapé. Página pública, sem login.
 *
 * O CSS global impõe max-width: 100% em div e 44px mínimos em botão, por isso
 * os limites de largura aqui usam "!". */

const MAX_QUANTITY = 20
const input = 'w-full rounded-xl border border-slate-300 bg-white px-3 py-3 text-base text-slate-900'
const primary = 'rounded-xl bg-[#4C60AA] font-bold text-white disabled:opacity-60'
// "Kit Máscara" é achado por "mascara".
const plain = (text) => String(text || '').normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()

function Stepper({ name, quantity, onChange, min = 0 }) {
  return (
    <div className="inline-flex items-center rounded-xl border border-slate-200 bg-white">
      <button type="button" aria-label={`Tirar um ${name}`} disabled={quantity <= min}
              className="flex items-center justify-center text-[#4C60AA] disabled:text-slate-300"
              onClick={() => onChange(quantity - 1)}><Minus size={18} /></button>
      <span className="w-7 text-center font-semibold">{quantity}</span>
      <button type="button" aria-label={`Mais um ${name}`} disabled={quantity >= MAX_QUANTITY}
              className="flex items-center justify-center text-[#4C60AA] disabled:text-slate-300"
              onClick={() => onChange(quantity + 1)}><Plus size={18} /></button>
    </div>
  )
}

/* Painel que sobe do rodapé no celular e fica centralizado em telas maiores. */
function Sheet({ title, onClose, children }) {
  return (
    <Dialog.Root open onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/60" />
        <Dialog.Content aria-describedby={undefined}
          className="fixed inset-x-0 bottom-0 z-50 !mx-auto max-h-[92vh] overflow-y-auto rounded-t-3xl bg-white text-slate-900 sm:bottom-6 sm:!max-w-lg sm:rounded-3xl">
          <div className="sticky top-0 z-10 flex items-center justify-between gap-3 bg-white px-4 py-2">
            <Dialog.Title className="!text-base font-bold">{title}</Dialog.Title>
            <Dialog.Close aria-label="Fechar" className="flex items-center justify-center rounded-full text-slate-500">
              <X size={20} />
            </Dialog.Close>
          </div>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

// Em promoção, mostra o preço normal riscado e até quando vale.
function Price({ product }) {
  if (!product.regular_price_cents) return brl(product.price_cents)
  return (
    <>
      <s className="mr-2 font-normal text-slate-400">{brl(product.regular_price_cents)}</s>
      <span className="text-emerald-700">{brl(product.price_cents)}</span>
      <span className="block text-xs font-normal text-slate-500">até {shortDate(product.promo_ends_on)}</span>
    </>
  )
}

export function PublicStore() {
  const { slug } = useParams()
  const navigate = useNavigate()
  const [store, setStore] = useState(null)
  const [error, setError] = useState(null)
  const [cart, setCart] = useState({})
  const [form, setForm] = useState({ name: '', phone: '', note: '' })
  const [sending, setSending] = useState(false)
  const [query, setQuery] = useState('')
  const [detail, setDetail] = useState(null) // { product, quantity }
  const [bagOpen, setBagOpen] = useState(false)

  useEffect(() => {
    apiService.getPublicStore(slug).then(setStore).catch((e) => setError(e.message))
  }, [slug])

  if (error) return <p className="p-10 text-center text-slate-600">{error}</p>
  if (!store) return <div className="flex justify-center p-16"><Loader2 className="animate-spin text-slate-500" /></div>

  const setQuantity = (id, quantity) => setCart((c) => ({ ...c, [id]: Math.max(0, Math.min(MAX_QUANTITY, quantity)) }))
  const chosen = store.products.filter((p) => cart[p.id] > 0)
  const count = chosen.reduce((sum, p) => sum + cart[p.id], 0)
  const total = chosen.reduce((sum, p) => sum + p.price_cents * cart[p.id], 0)
  const visible = store.products.filter((p) => plain(p.name).includes(plain(query.trim())))

  const openDetail = (product) => setDetail({ product, quantity: cart[product.id] || 1 })
  const addDetail = () => {
    setQuantity(detail.product.id, detail.quantity)
    setDetail(null)
  }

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
      <div className="h-28 bg-gradient-to-br from-[#1E2440] to-[#4C60AA] sm:h-40" />

      <main className="!mx-auto !max-w-3xl px-4 pb-32">
        <header className="-mt-10 rounded-2xl bg-white p-4 shadow-sm">
          <div className="flex items-center gap-3">
            <span aria-hidden="true" className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-[#1E2440] text-2xl font-bold text-white">
              {store.title.charAt(0).toUpperCase()}
            </span>
            <h1 className="min-w-0 !text-xl font-bold">{store.title}</h1>
          </div>
          {store.description && <p className="mt-3 whitespace-pre-line text-sm text-slate-600">{store.description}</p>}
          {store.card_installments && (
            <p className="mt-2 text-sm text-slate-600">{cardTerms(store.card_installments)}</p>
          )}
          <a className="mt-2 inline-flex items-center gap-2 text-sm font-semibold text-emerald-700" target="_blank" rel="noreferrer"
             href={waLink(store.whatsapp_phone, `Oi! Estou na loja ${store.title} e tenho uma dúvida.`)}>
            <MessageCircle size={16} /> Tirar dúvida no WhatsApp
          </a>
        </header>

        <div className="sticky top-0 z-20 !-mx-4 !max-w-none bg-slate-50 px-4 py-3">
          <label className="relative !block !w-full">
            <Search size={18} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input type="search" aria-label="Buscar produto" placeholder={`Buscar em ${store.title}`}
                   className={`${input} !w-full !pl-10`} value={query} onChange={(e) => setQuery(e.target.value)} />
          </label>
        </div>

        {visible.length === 0 && (
          <p className="py-10 text-center text-slate-500">
            {store.products.length === 0 ? 'Nenhum produto disponível no momento.' : 'Nenhum produto com esse nome.'}
          </p>
        )}

        <ul className="grid gap-3 md:grid-cols-2">
          {visible.map((p) => (
            <li key={p.id}>
              <button type="button" onClick={() => openDetail(p)}
                      className="flex h-full w-full gap-3 rounded-2xl border border-slate-200 bg-white p-3 text-left">
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="line-clamp-2 font-semibold">{p.name}</span>
                  {p.description && <span className="mt-1 line-clamp-2 text-sm text-slate-500">{p.description}</span>}
                  <span className="mt-auto pt-2 font-bold">
                    {p.sold_out ? <span className="text-slate-400">Esgotado</span> : <Price product={p} />}
                  </span>
                </span>
                <span className={`relative flex h-28 w-28 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-slate-100 ${p.sold_out ? 'opacity-50' : ''}`}>
                  {p.image_url
                    ? <img src={p.image_url} alt="" className="h-full w-full object-cover" loading="lazy" />
                    : <Package className="text-slate-400" />}
                  {cart[p.id] > 0 && (
                    <span className="absolute right-1 top-1 rounded-full bg-[#4C60AA] px-2 py-0.5 text-xs font-bold text-white">{cart[p.id]}</span>
                  )}
                </span>
              </button>
            </li>
          ))}
        </ul>

        {store.faqs.length > 0 && (
          <section className="mt-8 space-y-2">
            <h2 className="!text-base font-bold">Dúvidas frequentes</h2>
            {store.faqs.map((f) => (
              <details key={f.id} className="group rounded-2xl border border-slate-200 bg-white p-4">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 font-semibold">
                  {f.title} <ChevronDown size={18} className="shrink-0 text-slate-400 group-open:rotate-180" />
                </summary>
                {f.body && <p className="mt-2 whitespace-pre-line text-sm text-slate-600">{f.body}</p>}
                {f.image_url && <img src={f.image_url} alt={f.title} className="mt-2 max-w-full rounded-lg" loading="lazy" />}
              </details>
            ))}
          </section>
        )}
      </main>

      {count > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white p-3">
          <button type="button" onClick={() => setBagOpen(true)}
                  className={`${primary} !mx-auto flex w-full items-center justify-between gap-3 px-4 py-3 sm:!max-w-lg`}>
            <span className="flex items-center gap-2"><ShoppingBag size={18} /> {count}</span>
            <span>Ver sacola</span>
            <span>{brl(total)}</span>
          </button>
        </div>
      )}

      {detail && (
        <Sheet title={detail.product.name} onClose={() => setDetail(null)}>
          {detail.product.image_url && (
            <img src={detail.product.image_url} alt={detail.product.name} className="max-h-72 w-full bg-slate-100 object-contain" />
          )}
          <div className="space-y-3 p-4">
            {detail.product.description && <p className="whitespace-pre-line text-slate-600">{detail.product.description}</p>}
            <p className="text-lg font-bold"><Price product={detail.product} /></p>
            <a className="inline-flex items-center gap-2 text-sm font-semibold text-emerald-700" target="_blank" rel="noreferrer"
               href={waLink(store.whatsapp_phone, `Oi! Tenho uma dúvida sobre: ${detail.product.name}`)}>
              <MessageCircle size={16} /> Perguntar sobre este produto
            </a>
          </div>
          <div className="sticky bottom-0 flex items-center gap-3 border-t border-slate-200 bg-white p-4">
            {detail.product.sold_out ? (
              <p className="w-full text-center font-semibold text-slate-500">Esgotado</p>
            ) : (
              <>
                <Stepper name={detail.product.name} quantity={detail.quantity} min={1}
                         onChange={(quantity) => setDetail({ ...detail, quantity })} />
                <button type="button" onClick={addDetail} className={`${primary} flex flex-1 justify-between gap-2 px-4 py-3`}>
                  <span>{cart[detail.product.id] > 0 ? 'Atualizar' : 'Adicionar'}</span>
                  <span>{brl(detail.product.price_cents * detail.quantity)}</span>
                </button>
              </>
            )}
          </div>
        </Sheet>
      )}

      {bagOpen && chosen.length > 0 && (
        <Sheet title="Sua sacola" onClose={() => setBagOpen(false)}>
          <form onSubmit={submit} className="space-y-3 p-4">
            <ul className="divide-y divide-slate-100">
              {chosen.map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-3 py-2">
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold">{p.name}</span>
                    <span className="block text-sm text-slate-500">{brl(p.price_cents * cart[p.id])}</span>
                  </span>
                  <Stepper name={p.name} quantity={cart[p.id]} onChange={(quantity) => setQuantity(p.id, quantity)} />
                </li>
              ))}
            </ul>
            <div className="flex justify-between border-t border-slate-200 pt-3 text-lg font-bold"><span>Total</span><span>{brl(total)}</span></div>
            <input className={input} required maxLength={80} autoComplete="name" placeholder="Seu nome" aria-label="Seu nome"
                   value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            <input className={input} required type="tel" autoComplete="tel" placeholder="Seu WhatsApp com DDD" aria-label="Seu WhatsApp com DDD"
                   value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            <textarea className={input} maxLength={500} rows={2} placeholder="Observação (cor, tamanho, entrega…)" aria-label="Observação"
                      value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} />
            <button type="submit" disabled={sending} className={`${primary} w-full py-3`}>
              {sending ? 'Enviando…' : 'Ir para o pagamento'}
            </button>
          </form>
        </Sheet>
      )}
    </div>
  )
}
