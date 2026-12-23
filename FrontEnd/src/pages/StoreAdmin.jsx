import { useCallback, useEffect, useState } from 'react'
import { Check, Copy, ExternalLink, Inbox, Loader2, MessageCircle, RefreshCw, Share2 } from 'lucide-react'
import { toast } from 'sonner'
import { Card, CardContent } from '@/components/ui/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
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

const FIELDS = ['title', 'slug', 'description', 'whatsapp_phone', 'pix_key', 'card_installments', 'card_payment_link', 'active']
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

  const act = async (order, action, question, ...args) => {
    if (!window.confirm(question)) return
    setBusyId(order.id)
    try {
      await apiService[action](order.id, ...args)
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

  const open = store.persisted && store.active
  const toReview = orders.filter((o) => o.status === 'receipt_sent').length
  const missing = [
    { label: 'WhatsApp para dúvidas', done: Boolean(form.whatsapp_phone.trim()) },
    { label: 'Chave Pix', done: Boolean(form.pix_key.trim()) },
    { label: 'Ligar “Loja aberta” e salvar', done: false },
  ]

  return (
    <div>
    <div className="mx-auto !max-w-2xl space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="!text-2xl font-bold">Minha loja</h1>
        <span className="inline-flex items-center gap-2 rounded-full border px-3 py-1 text-sm font-semibold">
          <span className="h-2 w-2 rounded-full" style={{ background: open ? T.green : T.amber }} />
          {open ? 'Aberta' : 'Fechada'}
        </span>
      </header>

      <Card>
        <CardContent className="space-y-3 pt-6">
          {open ? (
            <>
              <p className="text-sm text-muted-foreground">Link para enviar aos clientes · {store.listed_count} produto(s) na vitrine</p>
              <code className="block break-all rounded-lg bg-muted px-3 py-2.5 text-sm">{link}</code>
              <div className="flex flex-wrap gap-2">
                <Button size="sm" onClick={copyLink}><Copy size={14} /> Copiar link</Button>
                <Button variant="outline" size="sm" asChild>
                  <a href={`https://wa.me/?text=${encodeURIComponent(`Oi! Este é o nosso catálogo: ${link}`)}`} target="_blank" rel="noreferrer">
                    <Share2 size={14} /> Enviar no WhatsApp
                  </a>
                </Button>
                <Button variant="ghost" size="sm" asChild><a href={link} target="_blank" rel="noreferrer"><ExternalLink size={14} /> Ver loja</a></Button>
              </div>
            </>
          ) : (
            <>
              <p className="font-semibold">Falta pouco para abrir sua loja</p>
              <ul className="space-y-1.5 text-sm">
                {missing.map((step) => (
                  <li key={step.label} className="flex items-center gap-2">
                    <span className="flex h-4 w-4 items-center justify-center rounded-full border"
                          style={step.done ? { background: T.green, borderColor: T.green, color: '#fff' } : undefined}>
                      {step.done && <Check size={11} />}
                    </span>
                    <span className={step.done ? 'text-muted-foreground line-through' : ''}>{step.label}</span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </CardContent>
      </Card>

      <Tabs defaultValue={open ? 'orders' : 'settings'} className="space-y-3">
        <TabsList className="grid !h-auto w-full grid-cols-2">
          <TabsTrigger value="orders">Pedidos{toReview > 0 ? ` (${toReview} para conferir)` : ''}</TabsTrigger>
          <TabsTrigger value="settings">Configurações</TabsTrigger>
        </TabsList>

        <TabsContent value="orders" className="space-y-3">
          <div className="flex justify-end">
            <Button variant="ghost" size="sm" onClick={loadOrders}><RefreshCw size={14} /> Atualizar</Button>
          </div>
          {orders.length === 0 && (
            <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed p-10 text-center text-muted-foreground">
              <Inbox size={28} />
              <p className="text-sm">Os pedidos dos clientes aparecem aqui.</p>
            </div>
          )}
          {orders.map((o) => (
            <div key={o.id} className="space-y-2 rounded-xl border bg-card p-4">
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
                      {store.card_installments ? 'Confirmar Pix' : 'Confirmar pagamento'}
                    </Button>
                    {store.card_installments && (
                      <Button size="sm" variant="outline" disabled={busyId === o.id}
                              onClick={() => act(o, 'confirmStoreOrder',
                                `O pagamento no cartão de ${brl(o.total_cents)} foi aprovado? Confirmar baixa o estoque e lança a receita.`,
                                'credit_card')}>
                        Confirmar cartão
                      </Button>
                    )}
                    <Button size="sm" variant="ghost" disabled={busyId === o.id}
                            onClick={() => act(o, 'cancelStoreOrder', `Cancelar o pedido ${o.code}?`)}>
                      Cancelar
                    </Button>
                  </>
                )}
              </div>
            </div>
          ))}
          {orders.length > 0 && <p className="text-xs text-muted-foreground">Um comprovante pode ser falso. Confira no banco se o Pix caiu antes de confirmar.</p>}
        </TabsContent>

        {/* forceMount: trocar de aba não descarta o que está sendo digitado */}
        <TabsContent value="settings" forceMount className="data-[state=inactive]:hidden">
          <Card>
            <CardContent className="pt-6">
              <form onSubmit={save} className="space-y-6">
                <fieldset className="space-y-4">
                  <legend className="mb-3 font-semibold">Sua loja</legend>
                  <div className="space-y-1.5"><Label htmlFor="title">Nome</Label><Input id="title" required maxLength={80} value={form.title} onChange={set('title')} /></div>
                  <div className="space-y-1.5">
                    <Label htmlFor="slug">Endereço do link</Label>
                    <div className="flex items-center gap-2">
                      <span className="shrink-0 text-sm text-muted-foreground">/loja/</span>
                      <Input id="slug" required value={form.slug} onChange={set('slug')} />
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="description">Apresentação</Label>
                    <Textarea id="description" rows={3} maxLength={1000} value={form.description} onChange={set('description')}
                              placeholder="Entrega, troca, horário de atendimento…" />
                  </div>
                </fieldset>

                <fieldset className="border-t pt-5">
                  <legend className="sr-only">Contato e pagamento</legend>
                  <p aria-hidden="true" className="mb-3 font-semibold">Contato e pagamento</p>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-1.5"><Label htmlFor="whatsapp_phone">WhatsApp (com DDD)</Label><Input id="whatsapp_phone" type="tel" placeholder="11 99999-9999" value={form.whatsapp_phone} onChange={set('whatsapp_phone')} /></div>
                    <div className="space-y-1.5"><Label htmlFor="pix_key">Chave Pix que recebe</Label><Input id="pix_key" placeholder="CPF, e-mail, telefone ou aleatória" value={form.pix_key} onChange={set('pix_key')} /></div>
                    <div className="space-y-1.5 sm:col-span-2">
                      <Label htmlFor="card_installments">Cartão de crédito via link de pagamento</Label>
                      <select id="card_installments" className="w-full rounded-md border bg-background px-3 py-2 text-sm"
                              value={form.card_installments} onChange={set('card_installments')}>
                        <option value="">Não aceito cartão</option>
                        {Array.from({ length: 12 }, (_, i) => i + 1).map((n) => (
                          <option key={n} value={n}>{n === 1 ? 'Somente à vista' : `Em até ${n} vezes`}</option>
                        ))}
                      </select>
                      <p className="text-xs text-muted-foreground">A taxa fica por conta do cliente.</p>
                    </div>
                    {form.card_installments && (
                      <div className="space-y-1.5 sm:col-span-2">
                        <Label htmlFor="card_payment_link">Link de pagamento no cartão</Label>
                        <Input id="card_payment_link" type="url" maxLength={500} placeholder="https://…"
                               value={form.card_payment_link} onChange={set('card_payment_link')} />
                        <p className="text-xs text-muted-foreground">
                          Aparece na página do pedido. Se ficar vazio, o cliente pede o link pelo WhatsApp.
                        </p>
                      </div>
                    )}
                  </div>
                </fieldset>

                <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-5">
                  <div className="flex items-center gap-3">
                    <Switch id="active" className="!min-h-0 !min-w-0" checked={form.active} onCheckedChange={(active) => setForm({ ...form, active })} />
                    <Label htmlFor="active">Loja aberta</Label>
                  </div>
                  <Button type="submit" disabled={saving} className="w-full sm:w-auto">{saving ? 'Salvando…' : 'Salvar'}</Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
    </div>
  )
}
