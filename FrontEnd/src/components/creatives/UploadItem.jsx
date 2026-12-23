import { Loader2, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { fromCents } from '@/lib/offers'

/* Uma imagem na fila de envio, com o que a IA leu para a vendedora revisar. */

export function UploadItem({ item, catalog, disabled, onChange, onRemove }) {
  const id = (name) => `${name}-${item.key}`
  const setProduct = (index, changes) =>
    onChange({ products: item.products.map((p, i) => (i === index ? { ...p, ...changes } : p)) })

  return (
    <li className="space-y-2 rounded-xl border p-3">
      <div className="flex items-start gap-2">
        <img src={item.preview} alt="" className="h-20 w-20 shrink-0 rounded-lg border object-cover" />
        <div className="min-w-0 flex-1">
          <Label htmlFor={id('title')}>Nome</Label>
          <Input id={id('title')} required maxLength={60} value={item.title} disabled={disabled}
            onChange={(e) => onChange({ title: e.target.value, typedTitle: true })} />
          {item.reading && (
            <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground" role="status">
              <Loader2 size={12} className="animate-spin" /> A IA está lendo a imagem…
            </p>
          )}
          {item.notice && <p className="mt-1 text-xs text-muted-foreground">{item.notice}</p>}
          {item.error && <p className="mt-1 text-xs text-danger" role="alert">{item.error}</p>}
        </div>
        <Button type="button" variant="ghost" size="icon" aria-label={`Tirar ${item.title} da lista`} disabled={disabled} onClick={onRemove}><X size={16} /></Button>
      </div>

      <div>
        <Label htmlFor={id('description')}>Quando a IA deve usar</Label>
        <Textarea id={id('description')} required rows={2} maxLength={300} value={item.description} disabled={disabled}
          placeholder="Ex.: quando a cliente perguntar sobre preço ou promoção"
          onChange={(e) => onChange({ description: e.target.value })} />
      </div>
      <div>
        <Label htmlFor={id('ends')}>Imagem válida até (opcional)</Label>
        <Input id={id('ends')} type="date" value={item.endsOn} disabled={disabled} onChange={(e) => onChange({ endsOn: e.target.value })} />
      </div>

      {item.products.length > 0 && (
        <fieldset className="space-y-2">
          <legend className="text-sm font-semibold">Produtos encontrados — confira os preços</legend>
          {item.products.map((p, index) => {
            const current = catalog.find((c) => c.id === p.productId)
            const field = (name) => `${name}-${item.key}-${index}`
            return (
              <div key={index} className="space-y-2 rounded-lg border p-2">
                <label className="flex min-h-11 items-center gap-2 text-sm font-medium">
                  <input type="checkbox" className="h-5 w-5" checked={p.include} disabled={disabled}
                    onChange={(e) => setProduct(index, { include: e.target.checked })} />
                  {current ? 'Atualizar no catálogo' : 'Cadastrar no catálogo'}
                </label>
                {p.include && (
                  <>
                    <Input aria-label="Nome do produto" required maxLength={120} value={p.name} disabled={disabled}
                      onChange={(e) => setProduct(index, { name: e.target.value })} />
                    <select aria-label="Produto do catálogo" value={p.productId || ''} disabled={disabled}
                      className="h-11 w-full rounded-md border bg-surface px-2 text-sm"
                      onChange={(e) => setProduct(index, { productId: Number(e.target.value) || null })}>
                      <option value="">Produto novo</option>
                      {catalog.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                    </select>
                    {current?.selling_price?.cents > 0 && (
                      <p className="text-xs text-muted-foreground">
                        Preço atual: R$ {fromCents(current.selling_price.cents)}
                        {current.promo_active ? ` (em promoção por R$ ${fromCents(current.promo_price_cents)})` : ''}
                      </p>
                    )}
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <Label htmlFor={field('price')}>Preço normal</Label>
                        <Input id={field('price')} inputMode="decimal" value={p.price} disabled={disabled}
                          placeholder={current ? 'manter' : 'R$'} onChange={(e) => setProduct(index, { price: e.target.value })} />
                      </div>
                      <div>
                        <Label htmlFor={field('promo')}>Preço promocional</Label>
                        <Input id={field('promo')} inputMode="decimal" value={p.promo} disabled={disabled}
                          onChange={(e) => setProduct(index, { promo: e.target.value })} />
                      </div>
                    </div>
                    {p.promo && (
                      <div>
                        <Label htmlFor={field('until')}>Promoção válida até</Label>
                        <Input id={field('until')} type="date" required value={p.endsOn} disabled={disabled}
                          onChange={(e) => setProduct(index, { endsOn: e.target.value })} />
                      </div>
                    )}
                  </>
                )}
              </div>
            )
          })}
        </fieldset>
      )}
    </li>
  )
}
