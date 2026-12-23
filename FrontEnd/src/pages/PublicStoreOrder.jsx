import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Check, ChevronLeft, Copy, CreditCard, Loader2, MessageCircle, Upload, X } from 'lucide-react'
import { toast } from 'sonner'
import { apiService } from '@/lib/api'
import { brl, cardTerms, waLink } from '@/lib/money'

/* Pedido da loja por link: chave Pix, envio do comprovante e situação. A
 * cliente pode voltar a este endereço quando quiser. */

const STATUS = {
  awaiting_receipt: 'Aguardando pagamento',
  receipt_sent: 'Comprovante enviado, aguardando conferência',
  confirmed: 'Pagamento confirmado',
  cancelled: 'Pedido cancelado',
}

// Etapas do acompanhamento: quantas já foram concluídas em cada situação.
const STEPS = ['Pedido feito', 'Comprovante enviado', 'Pagamento confirmado']
const DONE = { awaiting_receipt: 1, receipt_sent: 2, confirmed: 3 }

export function PublicStoreOrder() {
  const { slug, token } = useParams()
  const [order, setOrder] = useState(null)
  const [error, setError] = useState(null)
  const [sending, setSending] = useState(false)

  useEffect(() => {
    apiService.getPublicOrder(slug, token).then(setOrder).catch((e) => setError(e.message))
  }, [slug, token])

  // Enquanto o pedido está em aberto, a confirmação da loja aparece sozinha.
  const waiting = order?.status === 'awaiting_receipt' || order?.status === 'receipt_sent'
  useEffect(() => {
    if (!waiting) return undefined
    const timer = setInterval(() => apiService.getPublicOrder(slug, token).then(setOrder).catch(() => {}), 20000)
    return () => clearInterval(timer)
  }, [waiting, slug, token])

  if (error) return <p className="p-10 text-center text-slate-600">{error}</p>
  if (!order) return <div className="flex justify-center p-16"><Loader2 className="animate-spin text-slate-500" /></div>

  const copyPix = () => navigator.clipboard.writeText(order.pix_key)
    .then(() => toast.success('Chave Pix copiada'))
    .catch(() => toast.error('Não deu para copiar. Selecione a chave e copie.'))

  const sendReceipt = async (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setSending(true)
    try {
      setOrder(await apiService.sendPublicReceipt(slug, token, file))
      toast.success('Comprovante enviado')
    } catch (err) {
      toast.error(err.message)
    } finally {
      setSending(false)
    }
  }

  const done = DONE[order.status] || 0
  const card = 'rounded-2xl border border-slate-200 bg-white p-4'

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <nav className="bg-gradient-to-br from-[#1E2440] to-[#4C60AA] px-4 pb-14 pt-3 text-white">
        <Link to={`/loja/${slug}`} className="!mx-auto flex !max-w-md items-center gap-1 text-sm font-semibold">
          <ChevronLeft size={18} /> {order.store.title}
        </Link>
      </nav>

      <main className="!mx-auto -mt-10 !max-w-md space-y-3 px-4 pb-12">
        <header className={`${card} shadow-sm`}>
          <p className="text-sm text-slate-500">Pedido {order.code}</p>
          <h1 className="!text-xl font-bold">{STATUS[order.status]}</h1>
          {order.status === 'cancelled' ? (
            <p className="mt-3 flex items-center gap-2 text-sm text-red-600"><X size={16} /> Fale com a loja se precisar de ajuda.</p>
          ) : (
            <ol className="mt-4 space-y-3">
              {STEPS.map((step, index) => (
                <li key={step} className="flex items-center gap-3 text-sm" aria-current={index === done ? 'step' : undefined}>
                  <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 ${
                    index < done ? 'border-emerald-600 bg-emerald-600 text-white' : index === done ? 'border-[#4C60AA]' : 'border-slate-200'
                  }`}>
                    {index < done && <Check size={14} />}
                  </span>
                  <span className={index <= done ? 'font-semibold' : 'text-slate-400'}>{step}</span>
                </li>
              ))}
            </ol>
          )}
        </header>

        {waiting && (
          <section className={`${card} space-y-3`}>
            <h2 className="!text-base font-bold">1. Pague {brl(order.total_cents)} com Pix</h2>
            <p className="select-all break-all rounded-xl bg-slate-100 p-3 font-mono text-sm">{order.pix_key}</p>
            <button type="button" onClick={copyPix} className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#4C60AA] py-3 font-bold text-[#4C60AA]">
              <Copy size={16} /> Copiar chave Pix
            </button>
            <h2 className="!text-base pt-2 font-bold">2. Envie o comprovante</h2>
            <label className="!flex !w-full !flex-row cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#4C60AA] py-3 font-bold text-white">
              {sending ? <Loader2 size={18} className="animate-spin" /> : <Upload size={18} />}
              {order.status === 'receipt_sent' ? 'Trocar comprovante' : 'Escolher foto ou PDF'}
              <input type="file" accept="image/*,application/pdf" className="hidden" disabled={sending} onChange={sendReceipt} />
            </label>
          </section>
        )}

        {order.status === 'awaiting_receipt' && order.store.card_installments && (
          <section className={`${card} space-y-3`}>
            <h2 className="!text-base font-bold">Prefere pagar no cartão?</h2>
            <p className="text-sm text-slate-600">{cardTerms(order.store.card_installments)}</p>
            {order.card_payment_link ? (
              <>
                <a className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#4C60AA] py-3 font-bold text-[#4C60AA]"
                   target="_blank" rel="noreferrer" href={order.card_payment_link}>
                  <CreditCard size={16} /> Pagar no cartão
                </a>
                <p className="text-sm text-slate-600">
                  Se o link pedir o valor, informe {brl(order.total_cents)}. Depois envie o comprovante aqui nesta página.
                </p>
              </>
            ) : (
              <a className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#4C60AA] py-3 font-bold text-[#4C60AA]"
                 target="_blank" rel="noreferrer"
                 href={waLink(order.store.whatsapp_phone, `Oi! Quero pagar o pedido ${order.code} (${brl(order.total_cents)}) no cartão. Pode me enviar o link de pagamento?`)}>
                <MessageCircle size={16} /> Pedir link de pagamento
              </a>
            )}
          </section>
        )}

        <section className={`${card} space-y-2`}>
          <h2 className="!text-base font-bold">Resumo</h2>
          {order.items.map((i) => (
            <div key={i.product_id} className="flex justify-between gap-3 text-sm">
              <span>{i.quantity}x {i.name}</span><span className="shrink-0">{brl(i.quantity * i.unit_price_cents)}</span>
            </div>
          ))}
          <div className="flex justify-between border-t border-slate-200 pt-2 text-lg font-bold">
            <span>Total</span><span>{brl(order.total_cents)}</span>
          </div>
        </section>

        <a className={`${card} flex items-center justify-center gap-2 font-semibold text-emerald-700`} target="_blank" rel="noreferrer"
           href={waLink(order.store.whatsapp_phone, `Oi! Sobre o meu pedido ${order.code} na loja ${order.store.title}.`)}>
          <MessageCircle size={16} /> Falar no WhatsApp
        </a>
      </main>
    </div>
  )
}
