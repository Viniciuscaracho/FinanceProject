import { useState, useEffect, useCallback, useMemo, useRef } from 'react'
import { Link } from 'react-router-dom'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import { MessageCircle, RefreshCw, Sparkles, Loader2, Users, Mic, Image as ImageIcon, History, Copy, Check, Package, Send, Receipt } from 'lucide-react'
import { toast } from 'sonner'
import { apiService } from '@/lib/api'
import { T } from '@/lib/tokens'

/* Camada de leitura dos grupos de WhatsApp monitorados: lista os grupos
 * vistos, deixa ligar/desligar monitoramento, mostra as mensagens já lidas e
 * gera (sob demanda) um resumo por IA pra vendedora se situar rápido. Nada
 * aqui envia mensagem pro grupo — quem responde é ela, no próprio WhatsApp. */

const TYPE_BADGE = {
  audio: { label: 'Áudio', color: '#8B5CF6', icon: Mic },
  image: { label: 'Imagem', color: '#0EA5E9', icon: ImageIcon },
}

/* Exemplo mostrado quando a conta ainda não tem nenhum grupo visto — mesma
 * lógica do DemoBanner do Coaching: deixa claro que é exemplo e dá o próximo
 * passo (conectar o WhatsApp), em vez de uma tela vazia sem contexto. */
const DEMO_GROUPS = [
  { id: -1, group_jid: 'demo1@g.us', name: 'Promoção Verão 2026', monitored: true, unread_count: 3, last_message_at: new Date().toISOString() },
  { id: -2, group_jid: 'demo2@g.us', name: 'Clientes VIP', monitored: true, unread_count: 0, last_message_at: new Date(Date.now() - 3 * 3600_000).toISOString() },
]
const DEMO_SUMMARY = {
  summary_text: 'Três clientes perguntaram sobre o Produto A e uma cliente confirmou que vai buscar o pedido amanhã.',
  highlights: [
    {
      sender: 'Maria', text: 'Perguntou se o Produto A está disponível', needs_reply: true,
      draft_reply: 'Oi Maria! Vou confirmar a disponibilidade do Produto A e já te respondo.',
    },
    { sender: 'Fernanda', text: 'Confirmou que busca o pedido amanhã às 14h', needs_reply: false },
  ],
  mentioned_products: [
    { id: -1, name: 'Produto A', auto_reply_text: 'Produto A disponível. Consulte a equipe para confirmar os detalhes.', image_url: null },
  ],
}

export function WhatsappGroups() {
  const [groups, setGroups] = useState([])
  const [loading, setLoading] = useState(true)
  const [isDemo, setIsDemo] = useState(false)
  const [syncing, setSyncing] = useState(false)
  const [selectedId, setSelectedId] = useState(null)
  const [messages, setMessages] = useState([])
  const [messagesLoading, setMessagesLoading] = useState(false)
  const [summary, setSummary] = useState(null)
  const [summarizing, setSummarizing] = useState(false)
  const [history, setHistory] = useState(null)
  const [historyLoading, setHistoryLoading] = useState(false)
  const [copiedId, setCopiedId] = useState(null)
  const [drafts, setDrafts] = useState({})
  const [sendingIdx, setSendingIdx] = useState(null)
  const [products, setProducts] = useState([])
  const [saleForms, setSaleForms] = useState({})
  const [confirmingSaleId, setConfirmingSaleId] = useState(null)
  const selectionVersion = useRef(0)

  useEffect(() => {
    apiService.getProducts().then((data) => setProducts(data || [])).catch(() => setProducts([]))
  }, [])

  const setSaleForm = (messageId, patch) => {
    setSaleForms((f) => ({ ...f, [messageId]: { product_id: '', quantity: 1, ...f[messageId], ...patch } }))
  }

  const confirmSale = async (message) => {
    const form = saleForms[message.id] || {}
    if (!form.product_id) {
      toast.error('Escolha o produto antes de confirmar')
      return
    }
    setConfirmingSaleId(message.id)
    try {
      await apiService.confirmWhatsappSale(message.id, form.product_id, Number(form.quantity) || 1)
      toast.success('Venda confirmada — estoque e financeiro atualizados')
      setMessages((prev) => prev.map((m) => (m.id === message.id ? { ...m, sale_confirmed: true } : m)))
    } catch (err) {
      toast.error(err.message || 'Erro ao confirmar a venda')
    } finally {
      setConfirmingSaleId(null)
    }
  }

  const setDraft = (idx, value) => setDrafts((d) => ({ ...d, [idx]: value }))

  const sendReply = async (idx, text) => {
    if (!selectedId || isDemo || !text?.trim()) return
    const version = selectionVersion.current
    setSendingIdx(idx)
    try {
      await apiService.sendWhatsappGroupReply(selectedId, text.trim())
      toast.success('Enviado pro grupo!')
      if (version === selectionVersion.current) setDrafts((d) => ({ ...d, [idx]: '' }))
    } catch (err) {
      toast.error(err.message || 'Erro ao enviar a resposta')
    } finally {
      if (version === selectionVersion.current) setSendingIdx(null)
    }
  }

  const copyText = async (text, id) => {
    try {
      await navigator.clipboard.writeText(text)
      setCopiedId(id)
      toast.success('Texto copiado — é só colar no WhatsApp')
      setTimeout(() => setCopiedId((current) => (current === id ? null : current)), 2000)
    } catch {
      toast.error('Não consegui copiar — copia manualmente')
    }
  }

  const loadGroups = useCallback(async () => {
    try {
      const data = await apiService.getWhatsappGroups()
      if (data && data.length > 0) {
        setGroups(data)
        setIsDemo(false)
      } else {
        setGroups(DEMO_GROUPS)
        setIsDemo(true)
      }
    } catch (err) {
      toast.error(err.message || 'Erro ao carregar grupos do WhatsApp')
      setGroups(DEMO_GROUPS)
      setIsDemo(true)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { loadGroups() }, [loadGroups])

  // Quem precisa de atenção aparece primeiro: grupos com mensagem não
  // resumida ainda, depois os mais recentes.
  const sortedGroups = useMemo(() => (
    [...groups].sort((a, b) => {
      if ((b.unread_count || 0) !== (a.unread_count || 0)) return (b.unread_count || 0) - (a.unread_count || 0)
      return new Date(b.last_message_at || 0) - new Date(a.last_message_at || 0)
    })
  ), [groups])

  const selectedGroup = sortedGroups.find((g) => g.id === selectedId)

  useEffect(() => {
    let active = true
    const version = selectionVersion.current
    const isCurrent = () => active && version === selectionVersion.current
    setMessages([])
    if (!selectedId || isDemo || !selectedGroup?.monitored) {
      setMessagesLoading(false)
      return () => { active = false }
    }

    setMessagesLoading(true)
    apiService.getWhatsappGroupMessages(selectedId)
      .then((data) => { if (isCurrent()) setMessages(data || []) })
      .catch((err) => { if (isCurrent()) toast.error(err.message || 'Erro ao carregar mensagens do grupo') })
      .finally(() => { if (isCurrent()) setMessagesLoading(false) })

    return () => { active = false }
  }, [selectedId, isDemo, selectedGroup?.monitored])

  const initDrafts = (highlights) => {
    const next = {}
    ;(highlights || []).forEach((h, i) => { if (h.draft_reply) next[i] = h.draft_reply })
    setDrafts(next)
  }

  const selectGroup = (group) => {
    if (group.id === selectedId) return
    selectionVersion.current += 1
    setSelectedId(group.id)
    setMessages([])
    setMessagesLoading(false)
    setSummarizing(false)
    setHistoryLoading(false)
    setSendingIdx(null)
    if (isDemo) {
      setMessages([])
      setSummary(DEMO_SUMMARY)
      initDrafts(DEMO_SUMMARY.highlights)
      setHistory(null)
      return
    }
    setSummary(null)
    setDrafts({})
    setHistory(null)
  }

  const toggleMonitored = async (group, checked) => {
    if (isDemo) return
    setGroups((prev) => prev.map((g) => (g.id === group.id ? { ...g, monitored: checked } : g)))
    try {
      await apiService.updateWhatsappGroup(group.id, { monitored: checked })
      toast.success(checked ? `Monitorando "${group.name}"` : `Monitoramento desligado para "${group.name}"`)
    } catch (err) {
      setGroups((prev) => prev.map((g) => (g.id === group.id ? { ...g, monitored: !checked } : g)))
      toast.error(err.message || 'Erro ao atualizar o grupo')
    }
  }

  const syncNames = async () => {
    setSyncing(true)
    try {
      await apiService.syncWhatsappGroupNames()
      await loadGroups()
      toast.success('Nomes dos grupos atualizados')
    } catch (err) {
      toast.error(err.message || 'Erro ao buscar nomes na Evolution API')
    } finally {
      setSyncing(false)
    }
  }

  const generateSummary = async () => {
    if (!selectedId || isDemo) return
    const version = selectionVersion.current
    setSummarizing(true)
    try {
      const data = await apiService.summarizeWhatsappGroup(selectedId)
      if (version !== selectionVersion.current) return
      setSummary(data)
      initDrafts(data.highlights)
      setHistory(null)
      setGroups((prev) => prev.map((g) => (g.id === selectedId ? { ...g, unread_count: 0 } : g)))
    } catch (err) {
      if (version === selectionVersion.current) toast.error(err.message || 'Erro ao gerar o resumo')
    } finally {
      if (version === selectionVersion.current) setSummarizing(false)
    }
  }

  const toggleHistory = async () => {
    if (history !== null) { setHistory(null); return }
    if (isDemo) { setHistory([]); return }

    const version = selectionVersion.current
    setHistoryLoading(true)
    try {
      const data = await apiService.getWhatsappGroupSummaries(selectedId)
      if (version === selectionVersion.current) setHistory(data || [])
    } catch (err) {
      if (version === selectionVersion.current) toast.error(err.message || 'Erro ao carregar o histórico de resumos')
    } finally {
      if (version === selectionVersion.current) setHistoryLoading(false)
    }
  }

  return (
    <div className="p-4 sm:p-6 space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div>
          <h1 className="text-lg font-semibold" style={{ color: T.text }}>Grupos de WhatsApp</h1>
          <p className="text-sm" style={{ color: T.muted }}>
            Acompanhe o que rola nos grupos de venda e gere um resumo pra se situar rápido. Você responde pelo seu próprio WhatsApp.
          </p>
        </div>
        {!isDemo && (
          <Button variant="outline" size="sm" onClick={syncNames} disabled={syncing}>
            {syncing ? <Loader2 size={14} className="animate-spin" /> : <RefreshCw size={14} />}
            Buscar nomes dos grupos
          </Button>
        )}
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
              Assim que seu WhatsApp estiver conectado e uma mensagem chegar num grupo, ele aparece de verdade aqui.
              Clique num grupo de exemplo pra ver como fica o resumo.
            </p>
            <Link to="/settings" className="inline-flex items-center gap-1 text-sm font-semibold mt-2" style={{ color: '#4338CA' }}>
              Conectar WhatsApp →
            </Link>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-[320px_1fr] gap-4">
        {/* Lista de grupos */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><Users size={14} /> Grupos vistos</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            {loading ? (
              <div className="p-4 text-sm flex items-center gap-2" style={{ color: T.muted }}>
                <Loader2 size={14} className="animate-spin" /> Carregando...
              </div>
            ) : (
              <ul>
                {sortedGroups.map((group) => (
                  <li
                    key={group.id}
                    onClick={() => selectGroup(group)}
                    className="px-3 py-2.5 border-b last:border-b-0 cursor-pointer flex items-center justify-between gap-2"
                    style={{
                      borderColor: T.border,
                      background: selectedId === group.id ? 'rgba(76,96,170,0.08)' : 'transparent',
                    }}
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium truncate" style={{ color: T.text }}>{group.name}</p>
                      <p className="text-xs" style={{ color: T.muted }}>
                        {group.last_message_at ? new Date(group.last_message_at).toLocaleString('pt-BR') : 'sem mensagens'}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {group.unread_count > 0 && <Badge>{group.unread_count}</Badge>}
                      <Switch
                        checked={group.monitored}
                        onCheckedChange={(checked) => toggleMonitored(group, checked)}
                        onClick={(e) => e.stopPropagation()}
                        disabled={isDemo}
                        title={group.monitored ? 'Parar de monitorar' : 'Monitorar este grupo'}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        {/* Detalhe: mensagens + resumo */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <MessageCircle size={14} /> {selectedGroup ? selectedGroup.name : 'Selecione um grupo'}
            </CardTitle>
            {selectedGroup && !isDemo && (
              <div className="flex items-center gap-2">
                <Button variant="outline" size="sm" onClick={toggleHistory} disabled={historyLoading}>
                  {historyLoading ? <Loader2 size={14} className="animate-spin" /> : <History size={14} />}
                  {history !== null ? 'Fechar histórico' : 'Resumos anteriores'}
                </Button>
                <Button variant="primary" size="sm" onClick={generateSummary} disabled={summarizing}>
                  {summarizing ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />}
                  Gerar resumo
                </Button>
              </div>
            )}
          </CardHeader>
          <CardContent>
            {!selectedGroup ? (
              <p className="text-sm" style={{ color: T.muted }}>
                Escolha um grupo na lista ao lado pra ver as mensagens e gerar um resumo.
              </p>
            ) : !selectedGroup.monitored ? (
              <p className="text-sm" style={{ color: T.muted }}>
                Esse grupo ainda não está sendo monitorado — ligue a chavinha ao lado pra começar a ler as mensagens dele.
              </p>
            ) : (
              <div className="space-y-4">
                {history !== null && (
                  <div className="rounded-lg p-3" style={{ border: `1px solid ${T.border}` }}>
                    <p className="text-sm font-medium mb-2" style={{ color: T.text }}>Resumos anteriores</p>
                    {history.length === 0 ? (
                      <p className="text-sm" style={{ color: T.muted }}>Ainda não tem resumo gerado pra esse grupo.</p>
                    ) : (
                      <ul className="space-y-2">
                        {history.map((s) => (
                          <li key={s.id} className="text-sm pb-2 border-b last:border-b-0" style={{ borderColor: T.border }}>
                            <p className="text-xs" style={{ color: T.muted }}>
                              {s.created_at ? new Date(s.created_at).toLocaleString('pt-BR') : ''} · {s.messages_count} mensagens
                            </p>
                            <p style={{ color: T.text }}>{s.summary_text}</p>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}

                {summary && (
                  <div className="rounded-lg p-3" style={{ background: 'rgba(76,96,170,0.08)', border: `1px solid ${T.border}` }}>
                    <p className="text-sm font-medium mb-1" style={{ color: T.text }}>Resumo</p>
                    <p className="text-sm mb-2" style={{ color: T.text }}>{summary.summary_text}</p>
                    {summary.highlights?.length > 0 && (
                      <ul className="space-y-2">
                        {summary.highlights.map((h, i) => (
                          <li key={i} className="text-xs" style={{ color: T.muted }}>
                            <div>
                              <strong style={{ color: T.text }}>{h.sender}:</strong> {h.text}
                              {h.needs_reply && <Badge variant="destructive" className="ml-2">precisa responder</Badge>}
                            </div>
                            {h.needs_reply && !isDemo && (
                              <div className="mt-1.5 space-y-1">
                                <Textarea
                                  value={drafts[i] ?? ''}
                                  onChange={(e) => setDraft(i, e.target.value)}
                                  placeholder="Rascunho da resposta (revise antes de enviar)"
                                  rows={2}
                                  className="text-xs bg-white"
                                />
                                <Button
                                  size="sm" variant="primary"
                                  disabled={!drafts[i]?.trim() || sendingIdx === i}
                                  onClick={() => sendReply(i, drafts[i])}
                                >
                                  {sendingIdx === i ? <Loader2 size={12} className="animate-spin" /> : <Send size={12} />}
                                  Aprovar e enviar pro grupo
                                </Button>
                              </div>
                            )}
                            {h.needs_reply && isDemo && (
                              <div className="mt-1.5">
                                <Textarea value={drafts[i] ?? ''} readOnly rows={2} className="text-xs bg-white" />
                                <p className="text-xs italic mt-1">No modo exemplo o envio fica desativado.</p>
                              </div>
                            )}
                          </li>
                        ))}
                      </ul>
                    )}

                    {summary.mentioned_products?.length > 0 && (
                      <div className="mt-3 pt-3" style={{ borderTop: `1px solid ${T.border}` }}>
                        <p className="text-xs font-semibold uppercase mb-2 flex items-center gap-1" style={{ color: T.muted }}>
                          <Package size={12} /> Produtos mencionados — resposta pronta
                        </p>
                        <div className="space-y-2">
                          {summary.mentioned_products.map((p) => (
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
                                {p.auto_reply_text ? (
                                  <p className="text-xs" style={{ color: T.muted }}>{p.auto_reply_text}</p>
                                ) : (
                                  <p className="text-xs italic" style={{ color: T.muted }}>Cadastre um texto automático pra esse produto</p>
                                )}
                              </div>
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
                      <p className="text-sm" style={{ color: T.muted }}>Nenhuma mensagem lida ainda neste grupo.</p>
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

                              {m.is_potential_receipt && (
                                <div className="mt-2 rounded-md p-2" style={{ background: '#FFFBEB', border: '1px solid #FDE68A' }}>
                                  <p className="text-xs font-semibold flex items-center gap-1" style={{ color: '#92400E' }}>
                                    <Receipt size={12} /> Parece um comprovante de pagamento
                                    {m.detected_amount_cents > 0 && ` — R$ ${(m.detected_amount_cents / 100).toFixed(2).replace('.', ',')}`}
                                  </p>
                                  {m.media_url && (
                                    <img src={m.media_url} alt="Comprovante" className="mt-1.5 rounded max-h-32" />
                                  )}
                                  {m.sale_confirmed ? (
                                    <p className="text-xs mt-1.5 flex items-center gap-1" style={{ color: '#166534' }}>
                                      <Check size={12} /> Venda confirmada
                                    </p>
                                  ) : (
                                    <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                                      <select
                                        className="text-xs border rounded px-1.5 py-1"
                                        value={saleForms[m.id]?.product_id ?? ''}
                                        onChange={(e) => setSaleForm(m.id, { product_id: e.target.value })}
                                      >
                                        <option value="">Produto...</option>
                                        {products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                                      </select>
                                      <input
                                        type="number" min="1"
                                        className="text-xs border rounded px-1.5 py-1 w-14"
                                        value={saleForms[m.id]?.quantity ?? 1}
                                        onChange={(e) => setSaleForm(m.id, { quantity: e.target.value })}
                                      />
                                      <Button
                                        size="sm" variant="primary"
                                        disabled={confirmingSaleId === m.id}
                                        onClick={() => confirmSale(m)}
                                      >
                                        {confirmingSaleId === m.id ? <Loader2 size={12} className="animate-spin" /> : <Check size={12} />}
                                        Confirmar venda
                                      </Button>
                                    </div>
                                  )}
                                </div>
                              )}
                            </li>
                          )
                        })}
                      </ul>
                    )}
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
