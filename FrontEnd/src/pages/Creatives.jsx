import { useCallback, useEffect, useRef, useState } from 'react'
import { Check, ImagePlus, Loader2, Pause, Play, TextCursorInput, Trash2, X } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Switch } from '@/components/ui/switch'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { UploadItem } from '@/components/creatives/UploadItem'
import { useGridSelection } from '@/hooks/useGridSelection'
import { apiService } from '@/lib/api'
import { fitImage } from '@/lib/fitImage'
import { fromCents, shortDate, toCents } from '@/lib/offers'

/* Criativos: imagens que a IA anexa às mensagens automáticas quando combinam
 * com o que a cliente disse. No envio, a IA lê cada imagem e sugere o cadastro
 * e os produtos com preço; nada é gravado antes de a vendedora confirmar. */

const MAX = 50
// O servidor limita as requisições por IP; um intervalo evita estourar no envio em lote.
const UPLOAD_GAP_MS = 500
const ACCEPT = 'image/jpeg,image/png,image/webp'
const PLACEHOLDER = 'Ex.: quando a cliente perguntar sobre preço ou promoção'

const nameFrom = (file) => file.name.replace(/\.\w+$/, '').replace(/[_-]+/g, ' ').slice(0, 60)
const wait = () => new Promise((resolve) => setTimeout(resolve, UPLOAD_GAP_MS))

const suggestedProduct = (p) => ({
  include: true, productId: p.product_id, name: p.name,
  price: fromCents(p.selling_price_cents), promo: fromCents(p.promo_price_cents), endsOn: p.promo_ends_on || '',
})

const importItem = (p) => ({
  product_id: p.productId, name: p.name, selling_price_cents: toCents(p.price),
  promo_price_cents: toCents(p.promo), promo_ends_on: p.promo ? p.endsOn : null,
})

export function Creatives() {
  const [creatives, setCreatives] = useState(null)
  const [queue, setQueue] = useState([])
  const [catalog, setCatalog] = useState([])
  const [sending, setSending] = useState(null)
  const [dialog, setDialog] = useState(null)
  const [busy, setBusy] = useState(false)

  const load = useCallback(() => apiService.getCreatives().then(setCreatives).catch((e) => { setCreatives([]); toast.error(e.message) }), [])
  const loadCatalog = useCallback(() => apiService.getProducts().then((list) => setCatalog(list || [])).catch(() => {}), [])
  useEffect(() => { load(); loadCatalog() }, [load, loadCatalog])

  const ids = (creatives || []).map((c) => c.id)
  const selection = useGridSelection(ids)
  const chosen = (creatives || []).filter((c) => selection.selected.has(c.id))

  // Libera as miniaturas que sobraram ao sair da página.
  const queueRef = useRef(queue)
  queueRef.current = queue
  useEffect(() => () => queueRef.current.forEach((item) => URL.revokeObjectURL(item.preview)), [])

  const patch = (key, changes) => setQueue((current) => current.map((q) => (q.key === key ? { ...q, ...changes } : q)))

  // Uma leitura por vez, para não estourar o limite de requisições.
  const reading = useRef(Promise.resolve())
  const read = (item) => {
    reading.current = reading.current.then(async () => {
      if (!queueRef.current.some((q) => q.key === item.key)) return // tirada da lista
      try {
        const data = new FormData()
        data.append('image', await fitImage(item.file, { maxBytes: 1.5 * 1024 * 1024, maxSide: 1568 }))
        const found = await apiService.analyzeCreative(data)
        // O que a vendedora já digitou não é sobrescrito.
        setQueue((current) => current.map((q) => (q.key !== item.key ? q : {
          ...q,
          reading: false,
          title: q.typedTitle ? q.title : found.title || q.title,
          description: q.description || found.description || '',
          endsOn: q.endsOn || found.ends_on || '',
          products: (found.products || []).map(suggestedProduct),
        })))
      } catch (err) {
        patch(item.key, { reading: false, notice: `${err.message}. Preencha à mão.` })
      }
      await wait()
    })
  }

  const pick = (e) => {
    const files = [...(e.target.files || [])]
    e.target.value = ''
    const room = MAX - ids.length - queue.length
    if (files.length > room) toast.error(`O limite é de ${MAX} criativos: cabem mais ${Math.max(room, 0)}`)
    const items = files.slice(0, Math.max(room, 0)).map((file) => ({
      key: crypto.randomUUID?.() ?? `${Date.now()}-${Math.random()}`, file, preview: URL.createObjectURL(file),
      title: nameFrom(file), description: '', endsOn: '', products: [], reading: true,
    }))
    setQueue((current) => [...current, ...items])
    queueRef.current = [...queueRef.current, ...items]
    items.forEach(read)
  }

  const drop = (item) => {
    URL.revokeObjectURL(item.preview)
    setQueue((current) => current.filter((q) => q.key !== item.key))
  }

  const upload = async (e) => {
    e.preventDefault()
    const items = [...queue]
    let failed = 0
    for (const [index, item] of items.entries()) {
      setSending(`Enviando ${index + 1} de ${items.length}…`)
      let savedId = item.savedId
      try {
        if (!savedId) {
          const data = new FormData()
          data.append('title', item.title)
          data.append('description', item.description)
          data.append('ends_on', item.endsOn)
          data.append('active', 'true')
          data.append('image', await fitImage(item.file))
          savedId = (await apiService.saveCreative(null, data)).id
        }
        const products = item.products.filter((p) => p.include).map(importItem)
        if (products.length) await apiService.importProducts(savedId, products)
        drop(item)
      } catch (err) {
        failed += 1
        // Se a imagem já subiu, a nova tentativa grava só os produtos.
        patch(item.key, { savedId, error: savedId ? `Imagem salva, produtos não: ${err.message}` : err.message })
      }
      if (index < items.length - 1) await wait()
    }
    setSending(null)
    if (failed) toast.error(`${failed} de ${items.length} ficaram pendentes. Elas continuam na lista.`)
    else toast.success(items.length === 1 ? 'Salvo' : `${items.length} imagens salvas`)
    await Promise.all([load(), loadCatalog()])
  }

  const stillReading = queue.some((q) => q.reading)

  // Roda a ação, avisa e recarrega; fecha o diálogo só se der certo.
  const run = async (action, message) => {
    setBusy(true)
    try {
      await action()
      toast.success(message)
      setDialog(null)
      selection.clear()
    } catch (err) {
      toast.error(err.message)
    } finally {
      await load()
      setBusy(false)
    }
  }

  const setActive = (active) => run(() => apiService.updateCreatives([...selection.selected], { active }), active ? 'Ativados' : 'Pausados')

  const open = (creative, e) => {
    if (selection.consumeClick()) return
    if (selection.active) selection.toggle(creative.id, { shift: e.shiftKey })
    else setDialog({ type: 'edit', ...creative, file: null, preview: null })
  }

  const saveEdit = (e) => {
    e.preventDefault()
    const data = new FormData()
    data.append('title', dialog.title)
    data.append('description', dialog.description)
    data.append('active', dialog.active)
    data.append('ends_on', dialog.ends_on || '')
    run(async () => {
      if (dialog.file) data.append('image', await fitImage(dialog.file))
      await apiService.saveCreative(dialog.id, data)
    }, 'Criativo salvo')
  }

  const count = selection.selected.size
  const allSelected = count > 0 && count === ids.length
  const picker = (
    <input type="file" accept={ACCEPT} multiple className="sr-only" onChange={pick} disabled={!!sending} />
  )

  // Salvar fica fixo no rodapé enquanto há imagens na fila; some quando outra barra ou janela está na frente.
  const saveBar = queue.length > 0 && !selection.active && !dialog

  return (
    <div className="mx-auto max-w-4xl space-y-4" style={{ paddingBottom: selection.active ? 140 : saveBar ? 88 : 0 }}>
      <div>
        <h1 className="text-2xl font-bold">Criativos</h1>
        <p className="text-sm text-muted-foreground">
          Nas mensagens automáticas, a IA envia a imagem que combina com o que a cliente disse, no máximo uma vez por dia cada.
        </p>
      </div>

      <label className="flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-dashed px-4 py-4 text-sm font-medium focus-within:ring-2 focus-within:ring-accent">
        <ImagePlus size={18} /> Adicionar imagens (pode escolher várias)
        {picker}
      </label>

      {queue.length > 0 && (
        <form onSubmit={upload} className="space-y-3">
          <ul className="space-y-3">
            {queue.map((item) => (
              <UploadItem key={item.key} item={item} catalog={catalog} disabled={!!sending}
                onChange={(changes) => patch(item.key, changes)} onRemove={() => drop(item)} />
            ))}
          </ul>
          {/* As margens laterais repetem as do <main>, para o botão alinhar com o conteúdo. */}
          {saveBar && (
            <div className="fixed bottom-[calc(68px+env(safe-area-inset-bottom))] left-[calc(var(--sidebar-w,0px)+8px)] right-[8px] z-[60] md:bottom-4 md:left-[calc(var(--sidebar-w,0px)+16px)] md:right-[16px]">
              <div className="mx-auto max-w-4xl rounded-2xl border bg-surface p-2 shadow-lg">
                <Button type="submit" variant="primary" className="w-full" disabled={!!sending || stillReading}>
                  {sending || (stillReading ? 'Lendo imagens…' : `Confirmar e salvar ${queue.length === 1 ? '' : queue.length}`.trim())}
                </Button>
              </div>
            </div>
          )}
        </form>
      )}

      {creatives === null && <div className="flex justify-center p-6"><Loader2 className="animate-spin" /></div>}
      {creatives?.length === 0 && <p className="text-sm text-muted-foreground">Nenhum criativo cadastrado ainda.</p>}

      {ids.length > 0 && (
        <div className="flex items-center justify-between gap-2">
          <p className="text-sm text-muted-foreground">
            {selection.active ? 'Toque para marcar' : `${ids.length} de ${MAX} · segure uma imagem para selecionar várias`}
          </p>
          <Button variant="outline" size="sm" onClick={selection.active ? selection.clear : selection.start}>
            {selection.active ? 'Cancelar' : 'Selecionar'}
          </Button>
        </div>
      )}

      <ul ref={selection.gridRef} className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4">
        {creatives?.map((c) => {
          const marked = selection.selected.has(c.id)
          return (
            <li key={c.id} data-select-id={c.id} className="group relative select-none" style={{ WebkitTouchCallout: 'none' }}>
              <button type="button" onClick={(e) => open(c, e)} aria-label={`${selection.active ? 'Marcar' : 'Editar'} ${c.title}`}
                className={`block w-full overflow-hidden rounded-xl border text-left ${marked ? 'ring-2 ring-accent' : ''}`}>
                <img src={c.image_url} alt="" draggable={false}
                  className={`pointer-events-none aspect-square w-full object-cover transition-transform ${marked ? 'scale-90 rounded-lg' : ''} ${c.active && !c.expired ? '' : 'opacity-50'}`} />
                <span className="block truncate px-2 pt-1 text-sm font-medium">{c.title}</span>
                <span className="block truncate px-2 pb-2 text-xs text-muted-foreground">{c.expired ? `Vencido em ${shortDate(c.ends_on)}: não é enviado` : c.active ? c.description : 'Pausado'}</span>
              </button>
              <button type="button" role="checkbox" aria-checked={marked} aria-label={`Selecionar ${c.title}`}
                onClick={(e) => { if (!selection.consumeClick()) selection.toggle(c.id, { shift: e.shiftKey }) }}
                className={`absolute left-1 top-1 flex h-11 w-11 items-center justify-center transition-opacity focus-visible:opacity-100 ${selection.active ? '' : 'opacity-0 group-hover:opacity-100'}`}>
                <span className={`flex h-6 w-6 items-center justify-center rounded-full border-2 border-white shadow ${marked ? 'bg-accent text-white' : 'bg-black/30'}`}>
                  {marked && <Check size={14} />}
                </span>
              </button>
            </li>
          )
        })}
      </ul>

      {selection.active && (
        <div role="toolbar" aria-label="Ações da seleção"
          className="fixed inset-x-2 bottom-[calc(68px+env(safe-area-inset-bottom))] z-40 mx-auto max-w-xl rounded-2xl border bg-surface p-2 shadow-lg md:bottom-4">
          <div className="flex items-center justify-between gap-2 px-1">
            <strong className="text-sm" aria-live="polite">{count} {count === 1 ? 'selecionado' : 'selecionados'}</strong>
            <div className="flex">
              <Button variant="ghost" size="sm" onClick={allSelected ? selection.clear : selection.selectAll}>
                {allSelected ? 'Desmarcar todos' : 'Selecionar todos'}
              </Button>
              <Button variant="ghost" size="icon" aria-label="Sair da seleção" onClick={selection.clear}><X size={16} /></Button>
            </div>
          </div>
          <div className="grid grid-cols-4 gap-1">
            {[
              { label: 'Ativar', icon: <Play size={18} />, onClick: () => setActive(true) },
              { label: 'Pausar', icon: <Pause size={18} />, onClick: () => setActive(false) },
              { label: 'Descrição', icon: <TextCursorInput size={18} />, onClick: () => setDialog({ type: 'describe', description: '' }) },
              { label: 'Apagar', icon: <Trash2 size={18} />, onClick: () => setDialog({ type: 'delete' }), danger: true },
            ].map(({ label, icon, onClick, danger }) => (
              <button key={label} type="button" onClick={onClick} disabled={!count || busy}
                className={`flex h-14 flex-col items-center justify-center gap-1 rounded-lg text-xs font-medium disabled:opacity-40 ${danger ? 'text-danger' : ''}`}>
                {icon} {label}
              </button>
            ))}
          </div>
        </div>
      )}

      <Dialog open={!!dialog} onOpenChange={(value) => { if (!value && !busy) setDialog(null) }}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto">
          {dialog?.type === 'delete' && (
            <>
              <DialogHeader>
                <DialogTitle>Apagar {count === 1 ? '1 criativo' : `${count} criativos`}?</DialogTitle>
                <DialogDescription>{chosen.slice(0, 5).map((c) => c.title).join(', ')}{count > 5 ? ` e mais ${count - 5}` : ''}. Não dá para desfazer.</DialogDescription>
              </DialogHeader>
              <DialogFooter>
                <Button variant="outline" onClick={() => setDialog(null)} disabled={busy}>Cancelar</Button>
                <Button variant="destructive" disabled={busy} onClick={() => run(() => apiService.deleteCreatives([...selection.selected]), 'Apagados')}>Apagar</Button>
              </DialogFooter>
            </>
          )}

          {dialog?.type === 'describe' && (
            <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); run(() => apiService.updateCreatives([...selection.selected], { description: dialog.description }), 'Descrição alterada') }}>
              <DialogHeader>
                <DialogTitle>Quando a IA deve usar</DialogTitle>
                <DialogDescription>Substitui a descrição de {count === 1 ? '1 criativo' : `${count} criativos`}.</DialogDescription>
              </DialogHeader>
              <Textarea aria-label="Nova descrição" required rows={3} maxLength={300} value={dialog.description} placeholder={PLACEHOLDER}
                onChange={(e) => setDialog({ ...dialog, description: e.target.value })} />
              <DialogFooter><Button type="submit" disabled={busy}>Salvar</Button></DialogFooter>
            </form>
          )}

          {dialog?.type === 'edit' && (
            <form className="space-y-3" onSubmit={saveEdit}>
              <DialogHeader>
                <DialogTitle>Editar criativo</DialogTitle>
                <DialogDescription className="sr-only">Nome, imagem e quando a IA deve usar</DialogDescription>
              </DialogHeader>
              <img src={dialog.preview || dialog.image_url} alt={dialog.title} className="mx-auto max-h-48 rounded-lg border object-contain" />
              <label className="flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-md border text-sm font-medium">
                <ImagePlus size={14} /> Trocar imagem
                <input type="file" accept={ACCEPT} className="sr-only" onChange={(e) => {
                  const file = e.target.files?.[0]
                  if (file) setDialog({ ...dialog, file, preview: URL.createObjectURL(file) })
                }} />
              </label>
              <div>
                <Label htmlFor="title">Nome</Label>
                <Input id="title" required maxLength={60} value={dialog.title} onChange={(e) => setDialog({ ...dialog, title: e.target.value })} />
              </div>
              <div>
                <Label htmlFor="description">Quando a IA deve usar esta imagem</Label>
                <Textarea id="description" required rows={3} maxLength={300} value={dialog.description} onChange={(e) => setDialog({ ...dialog, description: e.target.value })} />
              </div>
              <div>
                <Label htmlFor="ends_on">Válida até (opcional)</Label>
                <Input id="ends_on" type="date" value={dialog.ends_on || ''} onChange={(e) => setDialog({ ...dialog, ends_on: e.target.value })} />
              </div>
              <div className="flex items-center justify-between">
                <Label htmlFor="active">Ativo</Label>
                <Switch id="active" checked={dialog.active} onCheckedChange={(active) => setDialog({ ...dialog, active })} />
              </div>
              <div className="sticky -bottom-4 -mx-4 -mb-4 border-t bg-card px-4 py-3 sm:-bottom-6 sm:-mx-6 sm:-mb-6 sm:px-6" style={{ maxWidth: 'none' }}>
                <DialogFooter className="m-0 border-0 p-0"><Button type="submit" variant="primary" disabled={busy}>Salvar</Button></DialogFooter>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
