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
import { Package, Plus, Pencil, Trash2, Loader2, ImagePlus, X, AlertCircle } from 'lucide-react'
import { toast } from 'sonner'
import { apiService } from '@/lib/api'
import { T } from '@/lib/tokens'

/* Catálogo de produtos/tópicos de venda: nome, palavras-chave (que vão
 * disparar o match com perguntas do grupo), foto e o texto que acompanha a
 * foto quando enviado. Isso ainda não manda nada sozinho — é só o cadastro
 * ("o lugar pra colocar a imagem e o texto"). O envio automático entra
 * quando o agente de IA for construído. */

const EMPTY_FORM = {
  name: '', auto_reply_text: '', keywords: [], keywordDraft: '',
  stock_quantity: '', selling_price_cents: '', imageFile: null, imagePreview: null,
}

/* Exemplo mostrado quando a conta ainda não tem nenhum produto cadastrado —
 * mesma lógica do modo exemplo da tela de Grupos: deixa claro que é exemplo
 * em vez de uma tela vazia sem contexto. */
const DEMO_PRODUCTS = [
  {
    id: -1, name: 'Produto A', keywords: ['produto a'], stock_quantity: 12,
    auto_reply_text: 'Produto A disponível. Consulte a equipe para confirmar os detalhes.',
    selling_price: { cents: 89000, currency: 'BRL', formatted: 'R$ 890,00' }, image_url: null,
  },
  {
    id: -2, name: 'Produto B', keywords: ['produto b'], stock_quantity: 5,
    auto_reply_text: 'Produto B disponível. Consulte a equipe para confirmar os detalhes.',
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

  return (
    <div className="p-4 sm:p-6 space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div>
          <h1 className="text-lg font-semibold" style={{ color: T.text }}>Produtos</h1>
          <p className="text-sm" style={{ color: T.muted }}>
            Cadastre cada item do catálogo com a foto e o texto que devem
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
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {products.map((product) => (
            <Card key={product.id}>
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
                  {!isDemo && (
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
          ))}
        </div>
      )}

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
                placeholder="Ex.: Produto A"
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
                placeholder="Digite e aperte Enter (ex.: produto a)"
              />
            </div>

            <div>
              <Label htmlFor="product-auto-reply">Texto que acompanha a foto</Label>
              <Textarea
                id="product-auto-reply"
                value={form.auto_reply_text}
                onChange={(e) => setForm((f) => ({ ...f, auto_reply_text: e.target.value }))}
                placeholder="Informe apenas detalhes comerciais aprovados para este item."
                rows={3}
              />
              <p className="mt-1 text-xs" style={{ color: T.muted }}>
                Não inclua doses, recomendações clínicas ou promessas de resultado. Encaminhe dúvidas de saúde a um profissional habilitado.
              </p>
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
