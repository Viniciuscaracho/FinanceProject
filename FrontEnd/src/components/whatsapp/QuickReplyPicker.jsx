import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Loader2, Send } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { apiService } from '@/lib/api'
import { T } from '@/lib/tokens'

/* Respostas prontas dentro da conversa: a que o assistente escolheu para a
 * pergunta vem primeiro. Nada é enviado sem o clique da vendedora. */
export function QuickReplyPicker({ conversationId, messageCount }) {
  const [data, setData] = useState(null)
  const [showAll, setShowAll] = useState(false)
  const [sendingId, setSendingId] = useState(null)

  useEffect(() => {
    let active = true
    apiService.getConversationQuickReplies(conversationId)
      .then((d) => { if (active) setData(d) })
      .catch(() => { if (active) setData(null) })
    return () => { active = false }
  }, [conversationId, messageCount])

  if (!data) return null

  const { suggested, others, source } = data
  const send = async (reply) => {
    setSendingId(reply.id)
    try {
      await apiService.sendConversationQuickReply(conversationId, reply.id)
      toast.success('Enviado pra cliente!')
    } catch (err) {
      toast.error(err.message || 'Erro ao enviar a resposta')
    } finally {
      setSendingId(null)
    }
  }

  const list = showAll ? [...suggested, ...others] : suggested

  return (
    <div className="space-y-2 rounded-lg p-3" style={{ border: `1px solid ${T.border}` }}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-medium" style={{ color: T.text }}>
          {!suggested.length ? 'Respostas prontas' : source === 'ai' ? 'Sugerida pelo assistente' : 'Respostas sugeridas'}
        </p>
        <div className="flex items-center gap-3 text-xs">
          {others.length > 0 && (
            <button type="button" className="underline" style={{ color: T.muted }} onClick={() => setShowAll(!showAll)}>
              {showAll ? 'Mostrar só as sugeridas' : `Ver todas (${suggested.length + others.length})`}
            </button>
          )}
          <Link to="/quick-replies" className="underline" style={{ color: T.muted }}>Cadastrar</Link>
        </div>
      </div>
      {list.map((reply) => (
        <div key={reply.id} className="flex items-start gap-2 text-sm">
          {reply.image_url && <img src={reply.image_url} alt={reply.title} className="h-12 w-12 shrink-0 rounded object-cover" />}
          <div className="min-w-0 flex-1">
            <p className="font-semibold" style={{ color: T.text }}>{reply.title}</p>
            {reply.body && <p className="whitespace-pre-line" style={{ color: T.muted }}>{reply.body}</p>}
          </div>
          <Button size="sm" variant="outline" disabled={sendingId !== null} onClick={() => send(reply)}>
            {sendingId === reply.id ? <Loader2 size={12} className="animate-spin" /> : <Send size={12} />} Enviar
          </Button>
        </div>
      ))}
    </div>
  )
}
