import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { toast } from 'sonner'
import { apiService } from '@/lib/api'

/* Comprovante detectado na conversa: a vendedora escolhe produto e quantidade. */
export function ConversationSale({ conversationId, message }) {
  const [products, setProducts] = useState([])
  const [productId, setProductId] = useState('')
  const [quantity, setQuantity] = useState(1)
  const [confirmed, setConfirmed] = useState(message.sale_confirmed)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    apiService.getProducts().then((data) => setProducts(data || [])).catch(() => setProducts([]))
  }, [])

  const confirm = async () => {
    setSaving(true)
    try {
      await apiService.confirmWhatsappConversationSale(conversationId, message.id, productId, Number(quantity) || 1)
      setConfirmed(true)
      toast.success('Venda confirmada — estoque e financeiro atualizados')
    } catch (err) {
      toast.error(err.message || 'Erro ao confirmar a venda')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="mt-2 rounded-md p-2" style={{ background: '#FFFBEB', border: '1px solid #FDE68A' }}>
      <p className="text-xs font-semibold" style={{ color: '#92400E' }}>
        Parece um comprovante de pagamento
        {message.detected_amount_cents > 0 && ` — R$ ${(message.detected_amount_cents / 100).toFixed(2).replace('.', ',')}`}
      </p>
      {message.media_url && <img src={message.media_url} alt="Comprovante" className="mt-1.5 rounded max-h-32" />}
      {confirmed ? (
        <p className="text-xs mt-1.5" style={{ color: '#166534' }}>Venda confirmada</p>
      ) : (
        <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
          <select className="text-xs border rounded px-1.5 py-1" value={productId} onChange={(e) => setProductId(e.target.value)}>
            <option value="">Produto...</option>
            {products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
          <input type="number" min="1" className="text-xs border rounded px-1.5 py-1 w-14" value={quantity} onChange={(e) => setQuantity(e.target.value)} />
          <Button size="sm" variant="primary" disabled={!productId || saving} onClick={confirm}>Confirmar venda</Button>
        </div>
      )}
    </div>
  )
}
