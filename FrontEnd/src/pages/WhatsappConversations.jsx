import { useState, useEffect, useCallback, useMemo, useRef } from 'react'
import { Link } from 'react-router-dom'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Textarea } from '@/components/ui/textarea'
import { MessageSquare, Sparkles, Loader2, User, Mic, Image as ImageIcon, History, Copy, Check, Package, Send } from 'lucide-react'
import { toast } from 'sonner'
import { apiService } from '@/lib/api'
import { T } from '@/lib/tokens'
import { ConversationSale } from '@/components/whatsapp/ConversationSale'
import { QuickReplyPicker } from '@/components/whatsapp/QuickReplyPicker'

/* Camada de leitura das conversas privadas com clientes, no número de vendas
 * da conta: lista quem já escreveu, mostra as mensagens já lidas e gera (sob
 * demanda) um rascunho de resposta por IA pra vendedora revisar e aprovar.
 * Nada aqui envia nada sozinho pra cliente — quem aprova e envia é sempre
 * ela, aqui mesmo (copiloto). */

const TYPE_BADGE = {
  audio: { label: 'Áudio', color: '#8B5CF6', icon: Mic },
  image: { label: 'Imagem', color: '#0EA5E9', icon: ImageIcon },
}

/* Exemplo mostrado quando a conta ainda não tem nenhuma conversa privada —
 * mesma lógica do modo exemplo das telas de Grupos e Produtos. */
const DEMO_CONVERSATIONS = [
  { id: -1, name: 'Maria Cliente', phone: '5511999990000', unread_count: 2, last_message_at: new Date().toISOString() },
  { id: -2, name: 'Fernanda', phone: '5511988880000', unread_count: 0, last_message_at: new Date(Date.now() - 3 * 3600_000).toISOString() },
]
const DEMO_MESSAGES = [
  { id: -1, sender: 'Maria Cliente', from_me: false, message_type: 'text', body: 'Oi! Vocês têm o Produto A?', created_at: new Date(Date.now() - 600_000).toISOString() },
  { id: -2, sender: 'Maria Cliente', from_me: false, message_type: 'text', body: 'Quanto custa e quanto tempo demora pra chegar?', created_at: new Date().toISOString() },
]
const DEMO_DRAFT = {
  draft_text: 'Oi Maria! Temos o Produto A no catálogo. Posso confirmar o preço e a previsão de entrega para você.',
  messages_count: 2,
  mentioned_products: [
    { id: -1, name: 'Produto A', auto_reply_text: 'Produto A disponível. Consulte a equipe para confirmar os detalhes.', image_url: null },
  ],
}

export function WhatsappConversations() {
  const [conversations, setConversations] = useState([])
  const [loading, setLoading] = useState(true)
  const [isDemo, setIsDemo] = useState(false)
  const [selectedId, setSelectedId] = useState(null)
  const [messages, setMessages] = useState([])
  const [messagesLoading, setMessagesLoading] = useState(false)
  const [draft, setDraft] = useState(null)
  const [draftText, setDraftText] = useState('')
  const [generating, setGenerating] = useState(false)
  const [history, setHistory] = useState(null)
  const [historyLoading, setHistoryLoading] = useState(false)
  const [sending, setSending] = useState(false)
  const [copiedId, setCopiedId] = useState(null)
  const selectionVersion = useRef(0)

  const loadConversations = useCallback(async () => {
    try {
      const data = await apiService.getWhatsappConversations()
      if (data && data.length > 0) {
        setConversations(data)
        setIsDemo(false)
      } else {
        setConversations(DEMO_CONVERSATIONS)
        setIsDemo(true)
      }
    } catch (err) {
      toast.error(err.message || 'Erro ao carregar conversas privadas')
      setConversations(DEMO_CONVERSATIONS)
      setIsDemo(true)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { loadConversations() }, [loadConversations])

  // Quem precisa de atenção aparece primeiro: conversas com mensagem sem
  // rascunho ainda, depois as mais recentes.
  const sortedConversations = useMemo(() => (
    [...conversations].sort((a, b) => {
      if ((b.unread_count || 0) !== (a.unread_count || 0)) return (b.unread_count || 0) - (a.unread_count || 0)
      return new Date(b.last_message_at || 0) - new Date(a.last_message_at || 0)
    })
  ), [conversations])

  const selectedConversation = sortedConversations.find((c) => c.id === selectedId)

  useEffect(() => {
    let active = true
    const version = selectionVersion.current
    const isCurrent = () => active && version === selectionVersion.current

    setMessages([])
    if (!selectedId || isDemo) {
      setMessagesLoading(false)
      return () => { active = false }
    }

    setMessagesLoading(true)
    apiService.getWhatsappConversationMessages(selectedId)
      .then((data) => { if (isCurrent()) setMessages(data || []) })
      .catch((err) => { if (isCurrent()) toast.error(err.message || 'Erro ao carregar mensagens da conversa') })
      .finally(() => { if (isCurrent()) setMessagesLoading(false) })

    return () => { active = false }
  }, [selectedId, isDemo])

  const selectConversation = (conversation) => {
    if (conversation.id === selectedId) return
    selectionVersion.current += 1
    setSelectedId(conversation.id)
    setMessages([])
    setGenerating(false)
    setHistoryLoading(false)
    setSending(false)
    setHistory(null)

    if (isDemo) {
      setDraft(DEMO_DRAFT)
      setDraftText(DEMO_DRAFT.draft_text)
      return
    }
    setDraft(null)
    setDraftText('')
  }

  const generateDraft = async () => {
    if (!selectedId || isDemo) return
    const version = selectionVersion.current
    setGenerating(true)
    try {
      const data = await apiService.generateWhatsappConversationDraft(selectedId)
      if (version !== selectionVersion.current) return
      setDraft(data)
      setDraftText(data.draft_text || '')
      setHistory(null)
      setConversations((prev) => prev.map((c) => (c.id === selectedId ? { ...c, unread_count: 0 } : c)))
    } catch (err) {
      if (version === selectionVersion.current) toast.error(err.message || 'Erro ao gerar o rascunho')
    } finally {
      if (version === selectionVersion.current) setGenerating(false)
    }
  }

  const sendReply = async () => {
    if (!selectedId || isDemo || !draftText.trim()) return
    const version = selectionVersion.current
    setSending(true)
    try {
      await apiService.sendWhatsappConversationReply(selectedId, draftText.trim())
      toast.success('Enviado pra cliente!')
      if (version === selectionVersion.current) {
        setDraft(null)
        setDraftText('')
        // Recarrega a conversa para a mensagem enviada aparecer na tela.
        apiService.getWhatsappConversationMessages(selectedId)
          .then((data) => { if (version === selectionVersion.current) setMessages(data || []) })
          .catch(() => {})
      }
    } catch (err) {
      if (version === selectionVersion.current) toast.error(err.message || 'Erro ao enviar a resposta')
    } finally {
      if (version === selectionVersion.current) setSending(false)
    }
  }

  const toggleHistory = async () => {
    if (history !== null) { setHistory(null); return }
    if (isDemo) { setHistory([]); return }

    const version = selectionVersion.current
    setHistoryLoading(true)
    try {
      const data = await apiService.getWhatsappConversationDrafts(selectedId)
      if (version === selectionVersion.current) setHistory(data || [])
    } catch (err) {
      if (version === selectionVersion.current) toast.error(err.message || 'Erro ao carregar o histórico de rascunhos')
    } finally {
      if (version === selectionVersion.current) setHistoryLoading(false)
    }
  }

  const sendPhoto = async (product) => {
    try {
      await apiService.sendWhatsappProductImage(selectedId, product.id)
      toast.success('Foto enviada pra cliente!')
    } catch (err) {
      toast.error(err.message || 'Erro ao enviar a foto')
    }
  }

  const copyText = async (text, id) => {
    try {
      await navigator.clipboard.writeText(text)
      setCopiedId(id)
      toast.success('Texto copiado')
      setTimeout(() => setCopiedId((current) => (current === id ? null : current)), 2000)
    } catch {
      toast.error('Não consegui copiar — copia manualmente')
    }
  }

  return (
    <div className="p-4 sm:p-6 space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div>
          <h1 className="text-lg font-semibold" style={{ color: T.text }}>Conversas privadas</h1>
          <p className="text-sm" style={{ color: T.muted }}>
            Clientes direcionadas pro seu número de vendas. A IA rascunha a resposta usando o catálogo — você revisa e aprova antes de enviar.
          </p>
        </div>
      </div>

      {isDemo && !loading && (
        <div
          className="rounded-lg p-3 flex items-start gap-3"
          style={{ background: 'linear-gradient(135deg, #EEF2FF 0%, #E8EDFF 100%)', border: '1px solid #C7D2FE' }}
        >
          <Sparkles size={16} color="#4338CA" className="mt-0.5 shrink-0" />
          <div className="min-w-0">
            <p className="text-sm font-semibold" style={{ color: '#3730A3' }}>Você está vendo um exemplo</p>
            <p className="text-sm mt-0.5" style={{ color: '#4338CA' }}>
              Ligue o atendente de IA no privado nas configurações do WhatsApp e direcione suas clientes pro número de vendas. Clique na conversa de exemplo pra ver como fica o rascunho.
            </p>
            <Link to="/settings" className="inline-flex items-center gap-1 text-sm font-semibold mt-2" style={{ color: '#4338CA' }}>
              Ir para Configurações →
            </Link>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-[320px_1fr] gap-4">
        {/* Lista de conversas */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><User size={14} /> Clientes</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            {loading ? (
              <div className="p-4 text-sm flex items-center gap-2" style={{ color: T.muted }}>
                <Loader2 size={14} className="animate-spin" /> Carregando...
              </div>
            ) : (
              <ul>
                {sortedConversations.map((conversation) => (
                  <li
                    key={conversation.id}
                    onClick={() => selectConversation(conversation)}
                    className="px-3 py-2.5 border-b last:border-b-0 cursor-pointer flex items-center justify-between gap-2"
                    style={{
                      borderColor: T.border,
                      background: selectedId === conversation.id ? 'rgba(76,96,170,0.08)' : 'transparent',
                    }}
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium truncate" style={{ color: T.text }}>{conversation.name}</p>
                      <p className="text-xs" style={{ color: T.muted }}>
                        {conversation.last_message_at ? new Date(conversation.last_message_at).toLocaleString('pt-BR') : 'sem mensagens'}
                      </p>
                    </div>
                    {conversation.unread_count > 0 && <Badge>{conversation.unread_count}</Badge>}
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        {/* Detalhe: mensagens + rascunho */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <MessageSquare size={14} /> {selectedConversation ? selectedConversation.name : 'Selecione uma conversa'}
            </CardTitle>
            {selectedConversation && !isDemo && (
              <div className="flex items-center gap-2">
                <Button variant="outline" size="sm" onClick={toggleHistory} disabled={historyLoading}>
                  {historyLoading ? <Loader2 size={14} className="animate-spin" /> : <History size={14} />}
                  {history !== null ? 'Fechar histórico' : 'Rascunhos anteriores'}
                </Button>
                <Button variant="primary" size="sm" onClick={generateDraft} disabled={generating}>
                  {generating ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />}
                  Gerar resposta
                </Button>
              </div>
            )}
          </CardHeader>
          <CardContent>
            {!selectedConversation ? (
              <p className="text-sm" style={{ color: T.muted }}>
                Escolha uma cliente na lista ao lado pra ver as mensagens e gerar uma resposta.
              </p>
            ) : (
              <div className="space-y-4">
                {history !== null && (
                  <div className="rounded-lg p-3" style={{ border: `1px solid ${T.border}` }}>
                    <p className="text-sm font-medium mb-2" style={{ color: T.text }}>Rascunhos anteriores</p>
                    {history.length === 0 ? (
                      <p className="text-sm" style={{ color: T.muted }}>Ainda não tem rascunho gerado pra essa conversa.</p>
                    ) : (
                      <ul className="space-y-2">
                        {history.map((d) => (
                          <li key={d.id} className="text-sm pb-2 border-b last:border-b-0" style={{ borderColor: T.border }}>
                            <p className="text-xs" style={{ color: T.muted }}>
                              {d.created_at ? new Date(d.created_at).toLocaleString('pt-BR') : ''} · {d.messages_count} mensagens
                            </p>
                            <p style={{ color: T.text }}>{d.draft_text}</p>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}

                {!isDemo && <QuickReplyPicker key={selectedId} conversationId={selectedId} messageCount={messages.length} />}

                {draft && (
                  <div className="rounded-lg p-3" style={{ background: 'rgba(76,96,170,0.08)', border: `1px solid ${T.border}` }}>
                    <p className="text-sm font-medium mb-1" style={{ color: T.text }}>Rascunho de resposta</p>
                    {isDemo ? (
                      <>
                        <Textarea value={draftText} readOnly rows={3} className="text-sm bg-white" />
                        <p className="text-xs italic mt-1">No modo exemplo o envio fica desativado.</p>
                      </>
                    ) : (
                      <div className="space-y-1.5">
                        <Textarea
                          value={draftText}
                          onChange={(e) => setDraftText(e.target.value)}
                          placeholder="Rascunho da resposta (revise antes de enviar)"
                          rows={3}
                          className="text-sm bg-white"
                        />
                        <Button
                          size="sm" variant="primary"
                          disabled={!draftText.trim() || sending}
                          onClick={sendReply}
                        >
                          {sending ? <Loader2 size={12} className="animate-spin" /> : <Send size={12} />}
                          Aprovar e enviar pra cliente
                        </Button>
                      </div>
                    )}

                    {draft.mentioned_products?.length > 0 && (
                      <div className="mt-3 pt-3" style={{ borderTop: `1px solid ${T.border}` }}>
                        <p className="text-xs font-semibold uppercase mb-2 flex items-center gap-1" style={{ color: T.muted }}>
                          <Package size={12} /> Produtos mencionados
                        </p>
                        <div className="space-y-2">
                          {draft.mentioned_products.map((p) => (
                            <div key={p.id} className="flex items-start gap-2 rounded-md p-2" style={{ background: '#fff' }}>
                              <div
                                className="w-10 h-10 rounded shrink-0 flex items-center justify-center overflow-hidden"
                                style={{ background: 'rgba(76,96,170,0.08)' }}
                              >
                                {p.image_url ? (
                                  <img src={p.image_url} alt={p.name} className="w-full h-full object-cover" />
                                ) : (
                                  <Package size={14} style={{ color: T.muted }} />
                                )}
                              </div>
                              <div className="min-w-0 flex-1">
                                <p className="text-xs font-semibold" style={{ color: T.text }}>{p.name}</p>
                                {p.auto_reply_text && <p className="text-xs" style={{ color: T.muted }}>{p.auto_reply_text}</p>}
                              </div>
                              {p.image_url && !isDemo && (
                                <Button variant="ghost" size="icon" title="Enviar foto pra cliente" onClick={() => sendPhoto(p)}>
                                  <Send size={14} />
                                </Button>
                              )}
                              {p.auto_reply_text && (
                                <Button
                                  variant="ghost" size="icon"
                                  title="Copiar texto"
                                  onClick={() => copyText(p.auto_reply_text, p.id)}
                                >
                                  {copiedId === p.id ? <Check size={14} /> : <Copy size={14} />}
                                </Button>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {!isDemo && (
                  <div>
                    <p className="text-xs font-semibold uppercase mb-2" style={{ color: T.muted }}>Mensagens recentes</p>
                    {messagesLoading ? (
                      <Loader2 size={14} className="animate-spin" />
                    ) : messages.length === 0 ? (
                      <p className="text-sm" style={{ color: T.muted }}>Nenhuma mensagem lida ainda nessa conversa.</p>
                    ) : (
                      <ul className="space-y-2 max-h-[420px] overflow-y-auto">
                        {messages.slice().reverse().map((m) => {
                          const badge = TYPE_BADGE[m.message_type]
                          return (
                            <li key={m.id} className="text-sm pb-2 border-b last:border-b-0" style={{ borderColor: T.border }}>
                              <div className="flex items-center gap-2 mb-0.5 flex-wrap">
                                <span className="font-medium" style={{ color: T.text }}>{m.sender}</span>
                                {badge && <Badge style={{ background: badge.color, color: '#fff', borderColor: 'transparent' }}>{badge.label}</Badge>}
                                {m.product_name && <Badge variant="secondary">{m.product_name}</Badge>}
                                <span className="text-xs" style={{ color: T.muted }}>
                                  {new Date(m.created_at).toLocaleString('pt-BR')}
                                </span>
                              </div>
                              <p style={{ color: T.muted }}>{m.body || '(sem texto)'}</p>
                              {m.is_potential_receipt && <ConversationSale conversationId={selectedId} message={m} />}
                            </li>
                          )
                        })}
                      </ul>
                    )}
                  </div>
                )}

                {isDemo && (
                  <div>
                    <p className="text-xs font-semibold uppercase mb-2" style={{ color: T.muted }}>Mensagens recentes</p>
                    <ul className="space-y-2">
                      {DEMO_MESSAGES.map((m) => (
                        <li key={m.id} className="text-sm pb-2 border-b last:border-b-0" style={{ borderColor: T.border }}>
                          <div className="flex items-center gap-2 mb-0.5">
                            <span className="font-medium" style={{ color: T.text }}>{m.sender}</span>
                            <span className="text-xs" style={{ color: T.muted }}>{new Date(m.created_at).toLocaleString('pt-BR')}</span>
                          </div>
                          <p style={{ color: T.muted }}>{m.body}</p>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
