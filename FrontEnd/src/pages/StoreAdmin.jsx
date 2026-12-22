import { useCallback, useEffect, useState } from 'react'
import { Copy, ExternalLink, Loader2, MessageCircle, RefreshCw } from 'lucide-react'
import { toast } from 'sonner'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Switch } from '@/components/ui/switch'
import { apiService } from '@/lib/api'
import { brl, waLink } from '@/lib/money'
import { T } from '@/lib/tokens'

/* Minha loja: configura o link público e confere os pedidos que chegam. */

const STATUS = {
  awaiting_receipt: { label: 'Aguardando pagamento', color: T.muted },
  receipt_sent: { label: 'Conferir comprovante', color: T.amber },
  confirmed: { label: 'Confirmado', color: T.green },
  cancelled: { label: 'Cancelado', color: T.red },
}

const FIELDS = ['title', 'slug', 'description', 'whatsapp_phone', 'pix_key', 'active']
const toForm = (store) => Object.fromEntries(FIELDS.map((f) => [f, store[f] ?? (f === 'active' ? false : '')]))

export function StoreAdmin() {
  const [store, setStore] = useState(null)
  const [form, setForm] = useState(null)
  const [orders, setOrders] = useState([])
  const [saving, setSaving] = useState(false)
  const [busyId, setBusyId] = useState(null)

  const loadOrders = useCallback(() => apiService.getStoreOrders().then(setOrders).catch((e) => toast.error(e.message)), [])

  useEffect(() => {
    apiService.getStorefront()
      .then((s) => { setStore(s); setForm(toForm(s)) })
      .catch((e) => toast.error(e.message))
    loadOrders()
    const timer = setInterval(loadOrders, 30000)
    return () => clearInterval(timer)
  }, [loadOrders])

  if (!form) return <div className="flex justify-center p-16"><Loader2 className="animate-spin" /></div>

  const link = `${window.location.origin}/loja/${store.slug}`
  const set = (field) => (e) => setForm({ ...form, [field]: e.target.value })
  const restricted = store.hidden.filter((p) => p.reason === 'restricted')
  const unpriced = store.hidden.filter((p) => p.reason === 'no_price')

  const save = async (e) => {
    e.preventDefault()
    setSaving(true)
    try {
      const saved = await apiService.updateStorefront(form)
      setStore(saved)
      setForm(toForm(saved))
      toast.success('Loja salva')
    } catch (err) {
      toast.error(err.message)
    } finally {
      setSaving(false)
    }
  }

  const act = async (order, action, question) => {
    if (!window.confirm(question)) return
    setBusyId(order.id)
    try {
      await apiService[action](order.id)
      await loadOrders()
    } catch (err) {
      toast.error(err.message)
    } finally {
      setBusyId(null)
    }
  }

  const copyLink = () => navigator.clipboard.writeText(link)
    .then(() => toast.success('Link copiado'))
    .catch(() => toast.error('Não deu para copiar o link'))

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div>
        <h1 className="text-2xl font-bold">Minha loja</h1>
        <p className="text-muted-foreground">Um link para a cliente escolher, pagar e enviar o comprovante.</p>
      </div>

      {store.persisted && store.active && (
        <Card>
          <CardContent className="flex flex-wrap items-center gap-2 pt-6">
            <code className="min-w-0 flex-1 break-all text-sm">{link}</code>
            <Button variant="outline" size="sm" onClick={copyLink}><Copy size={14} /> Copiar</Button>
            <Button variant="outline" size="sm" asChild><a href={link} target="_blank" rel="noreferrer"><ExternalLink size={14} /> Abrir</a></Button>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Pedidos</CardTitle>
          <Button variant="ghost" size="sm" onClick={loadOrders} aria-label="Atualizar pedidos"><RefreshCw size={14} /></Button>
        </CardHeader>
        <CardContent className="space-y-3">
          {orders.length === 0 && <p className="text-sm text-muted-foreground">Nenhum pedido ainda.</p>}
          {orders.map((o) => (
            <div key={o.id} className="space-y-2 rounded-lg border p-3">
              <div className="flex flex-wrap justify-between gap-2">
                <strong>{o.code} · {o.customer_name}</strong>
                <span style={{ color: STATUS[o.status].color, fontWeight: 700, fontSize: 13 }}>{STATUS[o.status].label}</span>
              </div>
              <p className="text-sm">{o.items.map((i) => `${i.quantity}x ${i.name}`).join(', ')} · <strong>{brl(o.total_cents)}</strong></p>
              {o.note && <p className="text-sm text-muted-foreground">{o.note}</p>}
              <div className="flex flex-wrap items-center gap-2">
                <Button variant="outline" size="sm" asChild>
                  <a target="_blank" rel="noreferrer"
                     href={waLink(o.customer_phone.length > 11 ? o.customer_phone : `55${o.customer_phone}`, `Oi ${o.customer_name}! Sobre o seu pedido ${o.code}.`)}>
                    <MessageCircle size={14} /> WhatsApp
                  </a>
                </Button>
                {o.receipt_url && (
                  <Button variant="outline" size="sm" asChild>
                    <a href={o.receipt_url} target="_blank" rel="noreferrer">Ver comprovante{o.receipt_is_pdf ? ' (PDF)' : ''}</a>
                  </Button>
                )}
                {(o.status === 'receipt_sent' || o.status === 'awaiting_receipt') && (
                  <>
                    <Button size="sm" disabled={busyId === o.id}
                            onClick={() => act(o, 'confirmStoreOrder', o.receipt_url
                              ? `O Pix de ${brl(o.total_cents)} caiu na sua conta? Confirmar baixa o estoque e lança a receita.`
                              : `Este pedido não tem comprovante. Confirmar mesmo assim o pagamento de ${brl(o.total_cents)}?`)}>
                      Confirmar pagamento
                    </Button>
                    <Button size="sm" variant="ghost" disabled={busyId === o.id}
                            onClick={() => act(o, 'cancelStoreOrder', `Cancelar o pedido ${o.code}?`)}>
                      Cancelar
                    </Button>
                  </>
                )}
              </div>
            </div>
          ))}
          <p className="text-xs text-muted-foreground">Um comprovante pode ser falso. Confira no banco se o Pix caiu antes de confirmar.</p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Configuração</CardTitle></CardHeader>
        <CardContent>
          <form onSubmit={save} className="space-y-3">
            <div><Label htmlFor="title">Nome da loja</Label><Input id="title" required maxLength={80} value={form.title} onChange={set('title')} /></div>
            <div><Label htmlFor="slug">Endereço do link (/loja/…)</Label><Input id="slug" required value={form.slug} onChange={set('slug')} /></div>
            <div>
              <Label htmlFor="description">Apresentação e dúvidas frequentes</Label>
              <Textarea id="description" rows={4} maxLength={1000} value={form.description} onChange={set('description')}
                        placeholder="Entrega, troca, horário de atendimento…" />
            </div>
            <div><Label htmlFor="whatsapp_phone">WhatsApp para dúvidas (com DDD)</Label><Input id="whatsapp_phone" type="tel" value={form.whatsapp_phone} onChange={set('whatsapp_phone')} /></div>
            <div><Label htmlFor="pix_key">Chave Pix que recebe</Label><Input id="pix_key" value={form.pix_key} onChange={set('pix_key')} /></div>
            <div className="flex items-center justify-between">
              <Label htmlFor="active">Loja aberta</Label>
              <Switch id="active" checked={form.active} onCheckedChange={(active) => setForm({ ...form, active })} />
            </div>
            <p className="text-sm text-muted-foreground">
              {store.listed_count} produto(s) do catálogo aparecem na loja. Preço, foto, estoque e descrição vêm do Catálogo.
            </p>
            {unpriced.length > 0 && <p className="text-sm" style={{ color: T.amber }}>Sem preço, por isso ocultos: {unpriced.map((p) => p.name).join(', ')}.</p>}
            {restricted.length > 0 && (
              <p className="text-sm" style={{ color: T.red }}>
                Medicamentos de prescrição não podem ser vendidos pela loja: {restricted.map((p) => p.name).join(', ')}.
              </p>
            )}
            <Button type="submit" disabled={saving}>{saving ? 'Salvando…' : 'Salvar'}</Button>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
