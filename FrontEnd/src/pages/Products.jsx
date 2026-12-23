import { useState, useEffect, useRef } from 'react'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog'
import { Package, Plus, Pencil, Trash2, Loader2, ImagePlus, X, AlertCircle, Check } from 'lucide-react'
import { toast } from 'sonner'
import { apiService } from '@/lib/api'
import { T } from '@/lib/tokens'
import { useGridSelection } from '@/hooks/useGridSelection'
import { fromCents, shortDate, toCents } from '@/lib/offers'

/* Catálogo de produtos/tópicos de venda: nome, palavras-chave (que vão
 * disparar o match com perguntas do grupo), foto e o texto que acompanha a
 * foto quando enviado. Isso ainda não manda nada sozinho — é só o cadastro
 * ("o lugar pra colocar a imagem e o texto"). O envio automático entra
 * quando o agente de IA for construído. */

const EMPTY_FORM = {
  name: '', auto_reply_text: '', keywords: [], keywordDraft: '',
  stock_quantity: '', selling_price_cents: '', promo_price: '', promo_ends_on: '', imageFile: null, imagePreview: null,
}

/* Exemplo mostrado quando a conta ainda não tem nenhum produto cadastrado —
 * mesma lógica do modo exemplo da tela de Grupos: deixa claro que é exemplo
 * em vez de uma tela vazia sem contexto. */
const DEMO_PRODUCTS = [
  {
    id: -1, name: 'Retatrutida', keywords: ['retatrutida', 'reta'], stock_quantity: 12,
    auto_reply_text: 'Retatrutida disponível! Aplicação semanal, caneta original. Me chama pra garantir a sua 💉',
    selling_price: { cents: 89000, currency: 'BRL', formatted: 'R$ 890,00' }, image_url: null,
  },
  {
    id: -2, name: 'Tirzepatida', keywords: ['tirzepatida', 'tirze'], stock_quantity: 5,
    auto_reply_text: 'Tirzepatida disponível nas doses 2.5mg, 5mg e 7.5mg! Fala comigo pra ver qual a sua 💜',
    selling_price: { cents: 76000, currency: 'BRL', formatted: 'R$ 760,00' }, image_url: null,
  },
]

export function Products() {
  const [products, setProducts] = useState([])
  const [loading, setLoading] = useState(true)
  const [isDemo, setIsDemo] = useState(false)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editingProduct, setEditingProduct] = useState(null)
  const [form, setForm] = useState(EMPTY_FORM)
  const [submitting, setSubmitting] = useState(false)
  const [formError, setFormError] = useState(null)
  const fileInputRef = useRef(null)
  const [confirmBulk, setConfirmBulk] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const ids = isDemo ? [] : products.map((p) => p.id)
  const selection = useGridSelection(ids)
  const count = selection.selected.size
  const allSelected = count > 0 && count === ids.length
  const chosen = products.filter((p) => selection.selected.has(p.id))

  const loadProducts = async () => {
    setLoading(true)
    try {
      const data = await apiService.getProducts()
      if (data && data.length > 0) {
        setProducts(data)
        setIsDemo(false)
      } else {
        setProducts(DEMO_PRODUCTS)
        setIsDemo(true)
      }
    } catch (err) {
      toast.error(err.message || 'Erro ao carregar produtos')
      setProducts(DEMO_PRODUCTS)
      setIsDemo(true)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { loadProducts() }, [])

  const openCreate = () => {
    setEditingProduct(null)
    setForm(EMPTY_FORM)
    setFormError(null)
    setDialogOpen(true)
  }

  const openEdit = (product) => {
    setEditingProduct(product)
    setForm({
      name: product.name || '',
      auto_reply_text: product.auto_reply_text || '',
      keywords: product.keywords || [],
      keywordDraft: '',
      stock_quantity: product.stock_quantity ?? '',
      selling_price_cents: product.selling_price?.cents ? (product.selling_price.cents / 100).toFixed(2) : '',
      promo_price: fromCents(product.promo_price_cents),
      promo_ends_on: product.promo_ends_on || '',
      imageFile: null,
      imagePreview: product.image_url || null,
    })
    setFormError(null)
    setDialogOpen(true)
  }

  const closeDialog = () => {
    setDialogOpen(false)
    setEditingProduct(null)
    setForm(EMPTY_FORM)
  }

  const addKeyword = () => {
    const value = form.keywordDraft.trim().toLowerCase()
    if (!value || form.keywords.includes(value)) {
      setForm((f) => ({ ...f, keywordDraft: '' }))
      return
    }
    setForm((f) => ({ ...f, keywords: [...f.keywords, value], keywordDraft: '' }))
  }

  const removeKeyword = (word) => {
    setForm((f) => ({ ...f, keywords: f.keywords.filter((k) => k !== word) }))
  }

  const handleKeywordKeyDown = (e) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault()
      addKeyword()
    }
  }

  const handleImageChange = (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    setForm((f) => ({ ...f, imageFile: file, imagePreview: URL.createObjectURL(file) }))
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!form.name.trim()) {
      setFormError('Dá um nome pro produto/tópico')
      return
    }

    setFormError(null)
    setSubmitting(true)
    try {
      const payload = {
        name: form.name.trim(),
        auto_reply_text: form.auto_reply_text,
        keywords: form.keywords,
        stock_quantity: form.stock_quantity === '' ? null : parseInt(form.stock_quantity, 10),
        selling_price_cents: form.selling_price_cents ? Math.round(parseFloat(form.selling_price_cents.replace(',', '.')) * 100) : 0,
        promo_price_cents: toCents(form.promo_price),
        promo_ends_on: form.promo_price ? form.promo_ends_on || null : null,
      }

      const saved = editingProduct
        ? await apiService.updateProduct(editingProduct.id, payload)
        : await apiService.createProduct(payload)

      if (form.imageFile) {
        await apiService.uploadProductImage(saved.id, form.imageFile)
      }

      toast.success(editingProduct ? `"${payload.name}" atualizado` : `"${payload.name}" cadastrado`)
      closeDialog()
      loadProducts()
    } catch (err) {
      setFormError(err.message || 'Erro ao salvar o produto')
    } finally {
      setSubmitting(false)
    }
  }

  const handleDelete = async (product) => {
    if (!window.confirm(`Excluir "${product.name}"? Isso não pode ser desfeito.`)) return
    try {
      await apiService.deleteProduct(product.id)
      setProducts((prev) => prev.filter((p) => p.id !== product.id))
      toast.success(`"${product.name}" excluído`)
    } catch (err) {
      toast.error(err.message || 'Erro ao excluir o produto')
    }
  }

  const handleBulkDelete = async () => {
    setDeleting(true)
    try {
      await apiService.deleteProducts([...selection.selected])
      toast.success(count === 1 ? '1 produto excluído' : `${count} produtos excluídos`)
      setConfirmBulk(false)
      selection.clear()
      await loadProducts()
    } catch (err) {
      toast.error(err.message || 'Erro ao excluir os produtos')
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div className="p-4 sm:p-6 space-y-4" style={{ paddingBottom: selection.active ? 140 : undefined }}>
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div>
          <h1 className="text-lg font-semibold" style={{ color: T.text }}>Produtos</h1>
          <p className="text-sm" style={{ color: T.muted }}>
            Cadastre cada tópico que você vende (ex.: "Retatrutida", "Tirzepatida") com a foto e o texto que devem
            acompanhar a resposta quando alguém perguntar sobre isso no grupo.
          </p>
        </div>
        <Button variant="primary" size="sm" onClick={openCreate}>
          <Plus size={14} /> Novo produto
        </Button>
      </div>

      {isDemo && !loading && (
        <div
          className="rounded-lg p-3 flex items-start gap-3"
          style={{ background: 'linear-gradient(135deg, #EEF2FF 0%, #E8EDFF 100%)', border: '1px solid #C7D2FE' }}
        >
          <Package size={16} color="#4338CA" className="mt-0.5 shrink-0" />
          <div className="min-w-0">
            <p className="text-sm font-semibold" style={{ color: '#3730A3' }}>Você está vendo um exemplo</p>
            <p className="text-sm mt-0.5" style={{ color: '#4338CA' }}>
              Assim que você cadastrar o primeiro produto de verdade, esses exemplos saem do lugar.
            </p>
          </div>
        </div>
      )}

      {loading ? (
        <div className="flex items-center gap-2 text-sm p-4" style={{ color: T.muted }}>
          <Loader2 size={14} className="animate-spin" /> Carregando...
        </div>
      ) : products.length === 0 ? (
        <Card>
          <CardContent className="p-6 text-center">
            <Package size={28} className="mx-auto mb-2" style={{ color: T.muted }} />
            <p className="text-sm" style={{ color: T.muted }}>
              Nenhum produto cadastrado ainda. Clique em "Novo produto" pra adicionar o primeiro.
            </p>
          </CardContent>
        </Card>
      ) : (
        <>
        {ids.length > 0 && (
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm" style={{ color: T.muted }}>
              {selection.active ? 'Toque para marcar' : `${ids.length} ${ids.length === 1 ? 'produto' : 'produtos'}`}
            </p>
            <Button variant="outline" size="sm" onClick={selection.active ? selection.clear : selection.start}>
              {selection.active ? 'Cancelar' : 'Selecionar'}
            </Button>
          </div>
        )}

        <div ref={selection.gridRef} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {products.map((product) => {
            const marked = selection.selected.has(product.id)
            return (
            <Card
              key={product.id}
              data-select-id={product.id}
              className={`${selection.active ? 'cursor-pointer select-none' : ''} ${marked ? 'ring-2 ring-accent' : ''}`}
              onClick={(e) => { if (!selection.consumeClick() && selection.active) selection.toggle(product.id, { shift: e.shiftKey }) }}
            >
              <CardContent className="p-3 space-y-2">
                <div className="flex gap-3">
                  <div
                    className="w-16 h-16 rounded-md shrink-0 flex items-center justify-center overflow-hidden"
                    style={{ background: 'rgba(76,96,170,0.08)' }}
                  >
                    {product.image_url ? (
                      <img src={product.image_url} alt={product.name} className="w-full h-full object-cover" />
                    ) : (
                      <ImagePlus size={18} style={{ color: T.muted }} />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold truncate" style={{ color: T.text }}>{product.name}</p>
                    {product.selling_price?.cents > 0 && (
                      <p className="text-xs" style={{ color: T.muted }}>{product.selling_price.formatted}</p>
                    )}
                    {product.promo_active && (
                      <p className="text-xs font-semibold text-emerald-700">
                        Promoção: R$ {fromCents(product.promo_price_cents)} até {shortDate(product.promo_ends_on)}
                      </p>
                    )}
                    {!product.image_url && (
                      <p className="text-xs flex items-center gap-1 mt-0.5" style={{ color: '#B45309' }}>
                        <AlertCircle size={11} /> sem foto
                      </p>
                    )}
                  </div>
                </div>

                {product.keywords?.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {product.keywords.map((k) => <Badge key={k} variant="secondary">{k}</Badge>)}
                  </div>
                )}

                {product.auto_reply_text && (
                  <p className="text-xs line-clamp-2" style={{ color: T.muted }}>{product.auto_reply_text}</p>
                )}

                <div className="flex items-center justify-between pt-1">
                  <span className="text-xs" style={{ color: T.muted }}>
                    {Number.isFinite(product.stock_quantity) ? `${product.stock_quantity} em estoque` : ''}
                  </span>
                  {selection.active && (
                    <button type="button" role="checkbox" aria-checked={marked} aria-label={`Selecionar ${product.name}`}
                      className="flex h-11 w-11 items-center justify-center">
                      <span className={`flex h-6 w-6 items-center justify-center rounded-full border-2 ${marked ? 'bg-accent text-white border-accent' : ''}`}>
                        {marked && <Check size={14} />}
                      </span>
                    </button>
                  )}
                  {!isDemo && !selection.active && (
                    <div className="flex gap-1">
                      <Button variant="ghost" size="icon" onClick={() => openEdit(product)} title="Editar">
                        <Pencil size={14} />
                      </Button>
                      <Button variant="ghost" size="icon" onClick={() => handleDelete(product)} title="Excluir">
                        <Trash2 size={14} />
                      </Button>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
            )
          })}
        </div>
        </>
      )}

      {/* As margens laterais repetem as do <main> e da página, para a barra alinhar com a grade. */}
      {selection.active && !confirmBulk && (
        <div role="toolbar" aria-label="Ações da seleção"
          className="fixed bottom-[calc(68px+env(safe-area-inset-bottom))] left-[calc(var(--sidebar-w,0px)+8px+1rem)] right-[calc(8px+1rem)] z-[60] flex flex-wrap items-center justify-between gap-2 rounded-2xl border bg-surface p-2 shadow-lg sm:left-[calc(var(--sidebar-w,0px)+8px+1.5rem)] sm:right-[calc(8px+1.5rem)] md:bottom-4 md:left-[calc(var(--sidebar-w,0px)+16px+1.5rem)] md:right-[calc(16px+1.5rem)]">
          <strong className="px-1 text-sm" aria-live="polite">{count} {count === 1 ? 'selecionado' : 'selecionados'}</strong>
          <div className="flex gap-1">
            <Button variant="ghost" size="sm" onClick={allSelected ? selection.clear : selection.selectAll}>
              {allSelected ? 'Desmarcar todos' : 'Selecionar todos'}
            </Button>
            <Button variant="destructive" size="sm" disabled={!count} onClick={() => setConfirmBulk(true)}>
              <Trash2 size={14} /> Excluir
            </Button>
          </div>
        </div>
      )}

      <Dialog open={confirmBulk} onOpenChange={(open) => { if (!deleting) setConfirmBulk(open) }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Excluir {count === 1 ? '1 produto' : `${count} produtos`}?</DialogTitle>
            <DialogDescription>
              {chosen.slice(0, 5).map((p) => p.name).join(', ')}{count > 5 ? ` e mais ${count - 5}` : ''}. Isso não pode ser desfeito.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmBulk(false)} disabled={deleting}>Cancelar</Button>
            <Button variant="destructive" onClick={handleBulkDelete} disabled={deleting}>
              {deleting && <Loader2 size={14} className="animate-spin" />}
              Excluir
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={dialogOpen} onOpenChange={(open) => (open ? setDialogOpen(true) : closeDialog())}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{editingProduct ? 'Editar produto' : 'Novo produto'}</DialogTitle>
            <DialogDescription>
              Quando alguém perguntar sobre esse tópico no grupo, essa é a foto e o texto que vão ajudar a responder.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-3">
            {formError && (
              <p className="text-sm px-3 py-2 rounded-md" style={{ background: '#FEF2F2', color: '#B91C1C' }}>{formError}</p>
            )}

            <div>
              <Label htmlFor="product-name">Nome do produto/tópico</Label>
              <Input
                id="product-name"
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                placeholder="Ex.: Retatrutida"
              />
            </div>

            <div>
              <Label htmlFor="product-image">Foto</Label>
              <input
                ref={fileInputRef}
                id="product-image"
                type="file"
                accept="image/*"
                onChange={handleImageChange}
                className="hidden"
              />
              <div className="flex items-center gap-3 mt-1">
                <div
                  className="w-16 h-16 rounded-md shrink-0 flex items-center justify-center overflow-hidden cursor-pointer"
                  style={{ background: 'rgba(76,96,170,0.08)' }}
                  onClick={() => fileInputRef.current?.click()}
                >
                  {form.imagePreview ? (
                    <img src={form.imagePreview} alt="Pré-visualização" className="w-full h-full object-cover" />
                  ) : (
                    <ImagePlus size={18} style={{ color: T.muted }} />
                  )}
                </div>
                <Button type="button" variant="outline" size="sm" onClick={() => fileInputRef.current?.click()}>
                  {form.imagePreview ? 'Trocar foto' : 'Escolher foto'}
                </Button>
              </div>
            </div>

            <div>
              <Label htmlFor="product-keywords">Palavras-chave (o que ela pode perguntar)</Label>
              <div className="flex flex-wrap gap-1 mb-1">
                {form.keywords.map((k) => (
                  <Badge key={k} variant="secondary" className="gap-1">
                    {k}
                    <button type="button" onClick={() => removeKeyword(k)} aria-label={`Remover ${k}`}>
                      <X size={10} />
                    </button>
                  </Badge>
                ))}
              </div>
              <Input
                id="product-keywords"
                value={form.keywordDraft}
                onChange={(e) => setForm((f) => ({ ...f, keywordDraft: e.target.value }))}
                onKeyDown={handleKeywordKeyDown}
                onBlur={addKeyword}
                placeholder="Digite e aperte Enter (ex.: reta, retatrutida)"
              />
            </div>

            <div>
              <Label htmlFor="product-auto-reply">Texto que acompanha a foto</Label>
              <Textarea
                id="product-auto-reply"
                value={form.auto_reply_text}
                onChange={(e) => setForm((f) => ({ ...f, auto_reply_text: e.target.value }))}
                placeholder="Ex.: Retatrutida disponível! Aplicação semanal. Me chama pra garantir o seu 💉"
                rows={3}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="product-stock">Estoque</Label>
                <Input
                  id="product-stock"
                  type="number"
                  min="0"
                  value={form.stock_quantity}
                  onChange={(e) => setForm((f) => ({ ...f, stock_quantity: e.target.value }))}
                  placeholder="opcional"
                />
              </div>
              <div>
                <Label htmlFor="product-price">Preço de venda (R$)</Label>
                <Input
                  id="product-price"
                  value={form.selling_price_cents}
                  onChange={(e) => setForm((f) => ({ ...f, selling_price_cents: e.target.value }))}
                  placeholder="opcional"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="product-promo">Preço promocional (R$)</Label>
                <Input id="product-promo" inputMode="decimal" value={form.promo_price} placeholder="opcional"
                  onChange={(e) => setForm((f) => ({ ...f, promo_price: e.target.value }))} />
              </div>
              <div>
                <Label htmlFor="product-promo-ends">Promoção até</Label>
                <Input id="product-promo-ends" type="date" required={!!form.promo_price} value={form.promo_ends_on}
                  onChange={(e) => setForm((f) => ({ ...f, promo_ends_on: e.target.value }))} />
              </div>
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={closeDialog}>Cancelar</Button>
              <Button type="submit" variant="primary" disabled={submitting}>
                {submitting && <Loader2 size={14} className="animate-spin" />}
                Salvar
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
