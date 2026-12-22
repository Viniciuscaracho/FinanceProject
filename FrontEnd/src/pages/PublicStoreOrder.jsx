import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Copy, Loader2, MessageCircle, Upload } from 'lucide-react'
import { toast } from 'sonner'
import { apiService } from '@/lib/api'
import { brl, waLink } from '@/lib/money'

/* Pedido da loja por link: chave Pix, envio do comprovante e situação. A
 * cliente pode voltar a este endereço quando quiser. */

const STATUS = {
  awaiting_receipt: 'Aguardando pagamento',
  receipt_sent: 'Comprovante enviado, aguardando conferência',
  confirmed: 'Pagamento confirmado',
  cancelled: 'Pedido cancelado',
}

export function PublicStoreOrder() {
  const { slug, token } = useParams()
  const [order, setOrder] = useState(null)
  const [error, setError] = useState(null)
  const [sending, setSending] = useState(false)

  useEffect(() => {
    apiService.getPublicOrder(slug, token).then(setOrder).catch((e) => setError(e.message))
  }, [slug, token])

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

  const open = order.status === 'awaiting_receipt' || order.status === 'receipt_sent'

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <main className="mx-auto max-w-md space-y-4 p-4 pb-12">
        <header className="pt-4">
          <p className="text-sm text-slate-500">{order.store.title} · pedido {order.code}</p>
          <h1 className="text-xl font-bold">{STATUS[order.status]}</h1>
        </header>

        <section className="space-y-2 rounded-xl border border-slate-200 bg-white p-4">
          {order.items.map((i) => (
            <div key={i.product_id} className="flex justify-between gap-3 text-sm">
              <span>{i.quantity}x {i.name}</span><span>{brl(i.quantity * i.unit_price_cents)}</span>
            </div>
          ))}
          <div className="flex justify-between border-t border-slate-200 pt-2 text-lg font-bold">
            <span>Total</span><span>{brl(order.total_cents)}</span>
          </div>
        </section>

        {open && (
          <>
            <section className="space-y-2 rounded-xl border border-slate-200 bg-white p-4">
              <h2 className="!text-base font-bold">1. Pague com Pix {brl(order.total_cents)}</h2>
              <p className="select-all break-all rounded-lg bg-slate-100 p-3 font-mono text-sm">{order.pix_key}</p>
              <button type="button" onClick={copyPix} className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-300 py-2.5 font-semibold">
                <Copy size={16} /> Copiar chave Pix
              </button>
            </section>

            <section className="space-y-2 rounded-xl border border-slate-200 bg-white p-4">
              <h2 className="!text-base font-bold">2. Envie o comprovante</h2>
              <label className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-emerald-700 py-3 font-bold text-white">
                {sending ? <Loader2 size={18} className="animate-spin" /> : <Upload size={18} />}
                {order.status === 'receipt_sent' ? 'Trocar comprovante' : 'Escolher foto ou PDF'}
                <input type="file" accept="image/*,application/pdf" className="hidden" disabled={sending} onChange={sendReceipt} />
              </label>
            </section>
          </>
        )}

        <a className="flex items-center justify-center gap-2 font-semibold text-emerald-700" target="_blank" rel="noreferrer"
           href={waLink(order.store.whatsapp_phone, `Oi! Sobre o meu pedido ${order.code} na loja ${order.store.title}.`)}>
          <MessageCircle size={16} /> Falar no WhatsApp
        </a>
        <Link to={`/loja/${slug}`} className="block text-center text-sm text-slate-500 underline">Voltar à loja</Link>
      </main>
    </div>
  )
}
