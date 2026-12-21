import { useState, useEffect, useCallback, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Brain, Send, Loader2, Network, MessageSquare, BookOpen,
  X, RefreshCw, BookMarked, ZoomIn, ZoomOut, Maximize2,
  Link2, Trash2, ChevronDown, ChevronUp,
} from 'lucide-react'
import { apiService } from '@/lib/api'

const BRAND = '#4C60AA'

const CATEGORY_COLORS = {
  Treino:      { color: '#10B981', bg: '#ECFDF5', border: '#A7F3D0' },
  'Negócios':  { color: '#F59E0B', bg: '#FFFBEB', border: '#FDE68A' },
  Filosofia:   { color: '#8B5CF6', bg: '#F5F3FF', border: '#DDD6FE' },
  'Ciência':   { color: '#3B82F6', bg: '#EFF6FF', border: '#BFDBFE' },
  Tecnologia:  { color: '#06B6D4', bg: '#ECFEFF', border: '#A5F3FC' },
  'Finanças':  { color: '#EF4444', bg: '#FEF2F2', border: '#FECACA' },
  Ingles:      { color: '#4C60AA', bg: '#EEF2FF', border: '#C7D2FE' },
  Outro:       { color: '#6B7280', bg: '#F9FAFB', border: '#E5E7EB' },
}

const TABS = [
  { key: 'chat',  label: 'Chat',  icon: MessageSquare },
  { key: 'nodes', label: 'Nodes', icon: BookOpen },
  { key: 'graph', label: 'Graph', icon: Network },
]

function cfgFor(category) {
  return CATEGORY_COLORS[category] || CATEGORY_COLORS.Outro
}

/* ── compute cluster positions ──────────────────────────────────────── */
function computePositions(nodes) {
  const positions = {}
  if (nodes.length === 0) return positions

  const byCategory = {}
  nodes.forEach(n => {
    const cat = n.category || 'Outro'
    if (!byCategory[cat]) byCategory[cat] = []
    byCategory[cat].push(n)
  })
  const cats = Object.keys(byCategory)

  if (cats.length === 1 || nodes.length <= 10) {
    const R = Math.max(160, nodes.length * 22)
    nodes.forEach((n, i) => {
      const angle = (2 * Math.PI * i) / nodes.length - Math.PI / 2
      positions[n.id] = { x: R * Math.cos(angle), y: R * Math.sin(angle) }
    })
  } else {
    const CLUSTER_R = Math.max(200, cats.length * 50)
    cats.forEach((cat, ci) => {
      const baseAngle = (2 * Math.PI * ci) / cats.length - Math.PI / 2
      const cx = CLUSTER_R * Math.cos(baseAngle)
      const cy = CLUSTER_R * Math.sin(baseAngle)
      const group = byCategory[cat]
      if (group.length === 1) {
        positions[group[0].id] = { x: cx, y: cy }
      } else {
        const innerR = Math.max(50, group.length * 16)
        group.forEach((n, ni) => {
          const a = (2 * Math.PI * ni) / group.length
          positions[n.id] = { x: cx + innerR * Math.cos(a), y: cy + innerR * Math.sin(a) }
        })
      }
    })
  }

  return positions
}

/* ── touch helper ───────────────────────────────────────────────────── */
function touchDist(touches) {
  const dx = touches[0].clientX - touches[1].clientX
  const dy = touches[0].clientY - touches[1].clientY
  return Math.sqrt(dx * dx + dy * dy)
}

/* ── Graph Tab ──────────────────────────────────────────────────────── */
function GraphTab({ nodes, edges, selectedId, onSelectId }) {
  const [tr, setTr]         = useState({ x: 0, y: 0, scale: 1 })
  const dragging            = useRef(false)
  const lastPt              = useRef({ x: 0, y: 0 })
  const lastTouches         = useRef([])
  const containerRef        = useRef(null)
  const SVG_W = 800, SVG_H  = 560

  const positions = computePositions(nodes)

  /* Zoom around container center */
  const zoom = useCallback((factor) => {
    setTr(t => ({ ...t, scale: Math.max(0.25, Math.min(5, t.scale * factor)) }))
  }, [])

  const fit = useCallback(() => setTr({ x: 0, y: 0, scale: 1 }), [])

  /* Wheel */
  const onWheel = useCallback(e => {
    e.preventDefault()
    zoom(e.deltaY > 0 ? 0.85 : 1.18)
  }, [zoom])

  useEffect(() => {
    const el = containerRef.current
    if (!el) return
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [onWheel])

  /* Mouse drag */
  const onMouseDown = e => {
    if (e.button !== 0) return
    dragging.current = true
    lastPt.current = { x: e.clientX, y: e.clientY }
  }
  const onMouseMove = e => {
    if (!dragging.current) return
    setTr(t => ({ ...t, x: t.x + e.clientX - lastPt.current.x, y: t.y + e.clientY - lastPt.current.y }))
    lastPt.current = { x: e.clientX, y: e.clientY }
  }
  const onMouseUp = () => { dragging.current = false }

  /* Touch */
  const onTouchStart = e => {
    if (e.touches.length === 1) {
      dragging.current = true
      lastPt.current = { x: e.touches[0].clientX, y: e.touches[0].clientY }
    } else if (e.touches.length === 2) {
      dragging.current = false
      lastTouches.current = [e.touches[0], e.touches[1]]
    }
  }
  const onTouchMove = e => {
    e.preventDefault()
    if (e.touches.length === 1 && dragging.current) {
      setTr(t => ({ ...t, x: t.x + e.touches[0].clientX - lastPt.current.x, y: t.y + e.touches[0].clientY - lastPt.current.y }))
      lastPt.current = { x: e.touches[0].clientX, y: e.touches[0].clientY }
    } else if (e.touches.length === 2 && lastTouches.current.length === 2) {
      const newDist  = touchDist(e.touches)
      const prevDist = touchDist(lastTouches.current)
      if (prevDist > 0) zoom(newDist / prevDist)
      lastTouches.current = [e.touches[0], e.touches[1]]
    }
  }
  const onTouchEnd = () => { dragging.current = false; lastTouches.current = [] }

  const selected = nodes.find(n => n.id === selectedId)

  if (nodes.length === 0) {
    return (
      <div style={{ textAlign: 'center', padding: '60px 20px', color: '#9CA3AF' }}>
        <Network size={40} style={{ margin: '0 auto 12px', opacity: 0.3 }} />
        <p style={{ margin: 0, fontSize: 14, fontWeight: 600, color: '#6B7280' }}>Grafo vazio</p>
        <p style={{ margin: '4px 0 0', fontSize: 12.5 }}>Converse com a IA para construir seu grafo de conhecimento</p>
      </div>
    )
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10, height: '100%', minHeight: 0 }}>
      {/* toolbar */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
        <button onClick={() => zoom(1.25)} title="Zoom +" style={toolBtn}>
          <ZoomIn size={14} />
        </button>
        <button onClick={() => zoom(0.8)} title="Zoom -" style={toolBtn}>
          <ZoomOut size={14} />
        </button>
        <button onClick={fit} title="Reset" style={toolBtn}>
          <Maximize2 size={14} />
        </button>
        <span style={{ fontSize: 11, color: '#9CA3AF', marginLeft: 4 }}>
          {nodes.length} nós · {edges.length} conexões
        </span>
        <span style={{ fontSize: 11, color: '#D1D5DB', marginLeft: 4 }}>
          Arrastar para mover · Scroll para zoom
        </span>
      </div>

      {/* svg canvas */}
      <div
        ref={containerRef}
        onMouseDown={onMouseDown}
        onMouseMove={onMouseMove}
        onMouseUp={onMouseUp}
        onMouseLeave={onMouseUp}
        onTouchStart={onTouchStart}
        onTouchMove={onTouchMove}
        onTouchEnd={onTouchEnd}
        style={{
          flex: selected ? '0 0 340px' : 1,
          minHeight: 240,
          border: '1.5px solid #E5E7EB',
          borderRadius: 14,
          overflow: 'hidden',
          background: '#FAFAFA',
          cursor: dragging.current ? 'grabbing' : 'grab',
          userSelect: 'none',
          touchAction: 'none',
        }}
      >
        <svg
          viewBox={`0 0 ${SVG_W} ${SVG_H}`}
          style={{ width: '100%', height: '100%', display: 'block' }}
        >
          <defs>
            <marker id="arr" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto">
              <path d="M0,1 L0,6 L6,3.5 z" fill="#D1D5DB" />
            </marker>
            <marker id="arr-sel" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto">
              <path d="M0,1 L0,6 L6,3.5 z" fill={BRAND} />
            </marker>
          </defs>

          <g transform={`translate(${SVG_W / 2 + tr.x},${SVG_H / 2 + tr.y}) scale(${tr.scale})`}>
            {/* edges */}
            {edges.map((e, i) => {
              const sp = positions[e.source_id]
              const tp = positions[e.target_id]
              if (!sp || !tp) return null
              const isSel = selectedId === e.source_id || selectedId === e.target_id
              const mx = (sp.x + tp.x) / 2
              const my = (sp.y + tp.y) / 2
              return (
                <g key={i}>
                  <line
                    x1={sp.x} y1={sp.y} x2={tp.x} y2={tp.y}
                    stroke={isSel ? BRAND : '#D1D5DB'}
                    strokeWidth={isSel ? 2 : 1.2}
                    strokeOpacity={isSel ? 1 : 0.7}
                    markerEnd={isSel ? 'url(#arr-sel)' : 'url(#arr)'}
                  />
                  {e.label && isSel && (
                    <text x={mx} y={my - 5} fontSize={9} fill={BRAND} textAnchor="middle" fontWeight={600}>
                      {e.label}
                    </text>
                  )}
                </g>
              )
            })}

            {/* nodes */}
            {nodes.map(n => {
              const pos = positions[n.id]
              if (!pos) return null
              const cfg    = cfgFor(n.category)
              const isSel  = selectedId === n.id
              const r      = isSel ? 32 : 24 + Math.min(n.conversation_count, 4) * 2
              const label  = n.title.length > 12 ? n.title.slice(0, 12) + '…' : n.title
              return (
                <g
                  key={n.id}
                  onClick={() => onSelectId(isSel ? null : n.id)}
                  style={{ cursor: 'pointer' }}
                >
                  {/* glow ring on selected */}
                  {isSel && (
                    <circle cx={pos.x} cy={pos.y} r={r + 6} fill="none" stroke={cfg.color} strokeWidth={2} strokeOpacity={0.3} />
                  )}
                  <circle
                    cx={pos.x} cy={pos.y} r={r}
                    fill={isSel ? cfg.bg : '#fff'}
                    stroke={cfg.color}
                    strokeWidth={isSel ? 2.5 : 1.5}
                  />
                  <text
                    x={pos.x} y={pos.y}
                    textAnchor="middle" dominantBaseline="middle"
                    fontSize={isSel ? 9 : 8}
                    fill={cfg.color}
                    fontWeight={700}
                    style={{ pointerEvents: 'none' }}
                  >
                    {label}
                  </text>
                </g>
              )
            })}
          </g>
        </svg>
      </div>

      {/* detail panel for selected node */}
      {selected && (
        <NodeDetailPanel
          node={selected}
          nodes={nodes}
          edges={edges}
          onClose={() => onSelectId(null)}
          onSelectId={onSelectId}
        />
      )}
    </div>
  )
}

/* ── Node Detail Panel ──────────────────────────────────────────────── */
function NodeDetailPanel({ node, nodes, edges, onClose, onSelectId }) {
  const cfg = cfgFor(node.category)
  const nodeById = {}
  nodes.forEach(n => { nodeById[n.id] = n })

  const connected = [
    ...edges.filter(e => e.source_id === node.id).map(e => ({ dir: 'out', node: nodeById[e.target_id], label: e.label })),
    ...edges.filter(e => e.target_id === node.id).map(e => ({ dir: 'in',  node: nodeById[e.source_id], label: e.label })),
  ].filter(c => c.node)

  return (
    <div style={{
      border: `1.5px solid ${cfg.border}`, borderRadius: 14,
      background: '#fff', padding: '14px 16px',
      display: 'flex', flexDirection: 'column', gap: 10,
      flexShrink: 0,
    }}>
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 }}>
        <div>
          <span style={{
            display: 'inline-block', fontSize: 10, fontWeight: 700, textTransform: 'uppercase',
            letterSpacing: 0.6, color: cfg.color, background: cfg.bg,
            borderRadius: 20, padding: '2px 8px', marginBottom: 6,
          }}>{node.category || 'Outro'}</span>
          <p style={{ margin: 0, fontSize: 15, fontWeight: 800, color: '#111827' }}>{node.title}</p>
        </div>
        <button onClick={onClose} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#9CA3AF', padding: 2, flexShrink: 0, lineHeight: 0 }}>
          <X size={15} />
        </button>
      </div>

      {node.summary && (
        <p style={{ margin: 0, fontSize: 13, color: '#374151', lineHeight: 1.6 }}>{node.summary}</p>
      )}

      {connected.length > 0 && (
        <div>
          <p style={{ margin: '0 0 6px', fontSize: 11, fontWeight: 700, color: '#9CA3AF', textTransform: 'uppercase', letterSpacing: 0.5 }}>
            <Link2 size={10} style={{ marginRight: 4, verticalAlign: 'middle' }} />
            Conexões
          </p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {connected.map((c, i) => {
              const cc = cfgFor(c.node.category)
              return (
                <button
                  key={i}
                  onClick={() => onSelectId(c.node.id)}
                  style={{
                    display: 'inline-flex', alignItems: 'center', gap: 4,
                    padding: '3px 10px', borderRadius: 20,
                    border: `1.5px solid ${cc.border}`, background: cc.bg,
                    color: cc.color, fontSize: 12, fontWeight: 600, cursor: 'pointer',
                  }}
                >
                  <span style={{ opacity: 0.7, fontSize: 10 }}>{c.dir === 'out' ? '→' : '←'}</span>
                  {c.node.title}
                  {c.label && <span style={{ fontSize: 10, opacity: 0.65 }}>· {c.label}</span>}
                </button>
              )
            })}
          </div>
        </div>
      )}

      <p style={{ margin: 0, fontSize: 11, color: '#D1D5DB' }}>
        {node.conversation_count} conversa{node.conversation_count !== 1 ? 's' : ''}
      </p>
    </div>
  )
}

/* ── Node Card (expandable) ─────────────────────────────────────────── */
function NodeCard({ node, nodes, edges, isSelected, onSelect, onDelete }) {
  const cfg = cfgFor(node.category)
  const nodeById = {}
  nodes.forEach(n => { nodeById[n.id] = n })

  const connected = [
    ...edges.filter(e => e.source_id === node.id).map(e => ({ dir: 'out', node: nodeById[e.target_id], label: e.label })),
    ...edges.filter(e => e.target_id === node.id).map(e => ({ dir: 'in',  node: nodeById[e.source_id], label: e.label })),
  ].filter(c => c.node)

  return (
    <div
      style={{
        borderRadius: 14,
        border: `1.5px solid ${isSelected ? cfg.color : cfg.border}`,
        background: isSelected ? cfg.bg : '#fff',
        padding: '14px 16px',
        display: 'flex', flexDirection: 'column', gap: 8,
        boxShadow: isSelected ? `0 0 0 3px ${cfg.border}` : '0 1px 3px rgba(0,0,0,0.05)',
        transition: 'all 0.15s',
        cursor: 'pointer',
      }}
      onClick={() => onSelect(isSelected ? null : node.id)}
    >
      {/* top row */}
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 }}>
        <div style={{ minWidth: 0, flex: 1 }}>
          <span style={{
            display: 'inline-block', fontSize: 10, fontWeight: 700,
            letterSpacing: 0.6, textTransform: 'uppercase',
            color: cfg.color, background: isSelected ? '#fff' : cfg.bg,
            borderRadius: 20, padding: '2px 8px', marginBottom: 5,
          }}>{node.category || 'Outro'}</span>
          <p style={{ margin: 0, fontSize: 14.5, fontWeight: 700, color: '#111827', lineHeight: 1.35 }}>
            {node.title}
          </p>
        </div>
        <div style={{ display: 'flex', gap: 4, flexShrink: 0 }}>
          <button
            onClick={e => { e.stopPropagation(); onDelete(node.id) }}
            style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#D1D5DB', padding: 2, lineHeight: 0 }}
          >
            <Trash2 size={13} />
          </button>
          {isSelected ? <ChevronUp size={14} style={{ color: cfg.color }} /> : <ChevronDown size={14} style={{ color: '#9CA3AF' }} />}
        </div>
      </div>

      {/* summary — always visible (truncated unless expanded) */}
      {node.summary && (
        <p style={{
          margin: 0, fontSize: 12.5, color: '#6B7280', lineHeight: 1.55,
          display: '-webkit-box', WebkitLineClamp: isSelected ? 99 : 2,
          WebkitBoxOrient: 'vertical', overflow: 'hidden',
        }}>{node.summary}</p>
      )}

      {/* connections — only when expanded */}
      {isSelected && connected.length > 0 && (
        <div onClick={e => e.stopPropagation()}>
          <p style={{ margin: '4px 0 6px', fontSize: 11, fontWeight: 700, color: '#9CA3AF', textTransform: 'uppercase', letterSpacing: 0.5 }}>
            <Link2 size={10} style={{ marginRight: 4, verticalAlign: 'middle' }} />
            Conexões
          </p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {connected.map((c, i) => {
              const cc = cfgFor(c.node.category)
              return (
                <span key={i} style={{
                  display: 'inline-flex', alignItems: 'center', gap: 4,
                  padding: '3px 10px', borderRadius: 20,
                  border: `1.5px solid ${cc.border}`, background: '#fff',
                  color: cc.color, fontSize: 12, fontWeight: 600,
                }}>
                  <span style={{ opacity: 0.6, fontSize: 10 }}>{c.dir === 'out' ? '→' : '←'}</span>
                  {c.node.title}
                  {c.label && <span style={{ fontSize: 10, opacity: 0.6 }}>· {c.label}</span>}
                </span>
              )
            })}
          </div>
        </div>
      )}

      {/* footer */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 2 }}>
        <span style={{ fontSize: 11, color: '#9CA3AF', display: 'flex', alignItems: 'center', gap: 4 }}>
          <Brain size={11} />
          {node.conversation_count} conversa{node.conversation_count !== 1 ? 's' : ''}
        </span>
        {connected.length > 0 && (
          <span style={{ fontSize: 11, color: '#9CA3AF', display: 'flex', alignItems: 'center', gap: 4 }}>
            <Link2 size={11} />
            {connected.length} conexã{connected.length === 1 ? 'o' : 'ões'}
          </span>
        )}
      </div>
    </div>
  )
}

/* ── Nodes tab ──────────────────────────────────────────────────────── */
function NodesTab({ nodes, edges, loading, selectedId, onSelectId, onDelete, onRefresh }) {
  const [filter, setFilter] = useState('all')

  const categories = ['all', ...Object.keys(CATEGORY_COLORS).filter(c =>
    nodes.some(n => (n.category || 'Outro') === c)
  )]

  const visible = filter === 'all' ? nodes : nodes.filter(n => (n.category || 'Outro') === filter)

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14, height: '100%', minHeight: 0 }}>
      {/* header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexShrink: 0 }}>
        <p style={{ margin: 0, fontSize: 13, color: '#6B7280' }}>
          {nodes.length} conceito{nodes.length !== 1 ? 's' : ''}
          {edges.length > 0 && ` · ${edges.length} conexã${edges.length === 1 ? 'o' : 'ões'}`}
        </p>
        <button
          onClick={onRefresh}
          style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#9CA3AF', padding: 4, lineHeight: 0 }}
        >
          <RefreshCw size={14} style={loading ? { animation: 'spin 1s linear infinite' } : undefined} />
        </button>
      </div>

      {/* category pills */}
      {categories.length > 2 && (
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', flexShrink: 0 }}>
          {categories.map(cat => {
            const cfg    = cat === 'all' ? { color: BRAND, bg: '#EEF2FF', border: '#C7D2FE' } : cfgFor(cat)
            const active = filter === cat
            return (
              <button
                key={cat}
                onClick={() => setFilter(cat)}
                style={{
                  padding: '4px 12px', borderRadius: 20,
                  border: `1.5px solid ${active ? cfg.color : '#E5E7EB'}`,
                  background: active ? cfg.bg : '#fff', color: active ? cfg.color : '#6B7280',
                  fontSize: 12, fontWeight: active ? 700 : 500, cursor: 'pointer',
                  transition: 'all 0.15s',
                }}
              >
                {cat === 'all' ? 'Todos' : cat}
              </button>
            )
          })}
        </div>
      )}

      {/* grid */}
      {loading && nodes.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '40px 0', color: '#9CA3AF' }}>
          <Loader2 size={24} style={{ animation: 'spin 1s linear infinite', margin: '0 auto 8px' }} />
          <p style={{ margin: 0, fontSize: 13 }}>Carregando...</p>
        </div>
      ) : visible.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '40px 20px', color: '#9CA3AF' }}>
          <Brain size={32} style={{ margin: '0 auto 12px', opacity: 0.35 }} />
          <p style={{ margin: 0, fontSize: 14, fontWeight: 600, color: '#6B7280' }}>Nenhum conceito ainda</p>
          <p style={{ margin: '4px 0 0', fontSize: 12.5 }}>Converse com a IA e os conceitos aparecerão aqui</p>
        </div>
      ) : (
        <div style={{ overflowY: 'auto', flex: 1, minHeight: 0 }}>
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))',
            gap: 10,
          }}>
            {visible.map(n => (
              <NodeCard
                key={n.id}
                node={n}
                nodes={nodes}
                edges={edges}
                isSelected={selectedId === n.id}
                onSelect={onSelectId}
                onDelete={onDelete}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

/* ── Knowledge Chat ─────────────────────────────────────────────────── */
function KnowledgeChat({ onNodesAdded }) {
  const [messages, setMessages] = useState([
    { role: 'assistant', content: 'Olá! Sobre o que você quer aprender hoje? Pode perguntar em português ou inglês.' }
  ])
  const [input, setInput]     = useState('')
  const [sending, setSending] = useState(false)

  const bottomRef   = useRef(null)
  const inputRef    = useRef(null)
  const messagesRef = useRef(messages)
  messagesRef.current = messages

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  const send = useCallback(async () => {
    const text = input.trim()
    if (!text || sending) return
    setMessages(prev => [...prev, { role: 'user', content: text }])
    setInput('')
    setSending(true)
    try {
      const history = messagesRef.current.slice(1).map(m => ({ role: m.role, content: m.content }))
      const res = await apiService.knowledgeChat(text, history)
      if (res?.reply) {
        setMessages(prev => [...prev, { role: 'assistant', content: res.reply }])
        const total = (res.nodes_saved || 0) + (res.edges_saved || 0)
        if (total > 0) {
          setMessages(prev => [...prev, {
            role: 'system',
            content: `🧠 ${res.nodes_saved || 0} conceito${res.nodes_saved !== 1 ? 's' : ''} + ${res.edges_saved || 0} conexão${res.edges_saved !== 1 ? 'ões' : ''} salvos`,
          }])
          onNodesAdded?.()
          try { new BroadcastChannel('orbi_knowledge').postMessage(1) } catch {}
        }
      }
    } catch {
      setMessages(prev => [...prev, { role: 'assistant', content: '⚠️ Não foi possível alcançar o agente. Tente novamente.' }])
    } finally {
      setSending(false)
      setTimeout(() => inputRef.current?.focus(), 50)
    }
  }, [input, sending, onNodesAdded])

  const handleKey = e => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send() }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0 }}>
      <div style={{ flex: 1, overflowY: 'auto', padding: '16px 0', display: 'flex', flexDirection: 'column', gap: 12 }}>
        {messages.map((m, i) => {
          if (m.role === 'system') {
            return (
              <div key={i} style={{ textAlign: 'center' }}>
                <span style={{ display: 'inline-block', fontSize: 11.5, color: '#6B7280', background: '#F3F4F6', borderRadius: 20, padding: '3px 12px' }}>{m.content}</span>
              </div>
            )
          }
          const isUser = m.role === 'user'
          return (
            <div key={i} style={{ display: 'flex', justifyContent: isUser ? 'flex-end' : 'flex-start' }}>
              <div style={{
                maxWidth: '78%', background: isUser ? BRAND : '#F3F4F6',
                color: isUser ? '#fff' : '#111827',
                borderRadius: isUser ? '18px 18px 4px 18px' : '18px 18px 18px 4px',
                padding: '10px 14px', fontSize: 14, lineHeight: 1.55,
                whiteSpace: 'pre-wrap', wordBreak: 'break-word',
              }}>{m.content}</div>
            </div>
          )
        })}
        {sending && (
          <div style={{ display: 'flex', justifyContent: 'flex-start' }}>
            <div style={{ background: '#F3F4F6', borderRadius: '18px 18px 18px 4px', padding: '10px 14px', display: 'flex', gap: 4, alignItems: 'center' }}>
              <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#9CA3AF', animation: 'pulse 1s infinite' }} />
              <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#9CA3AF', animation: 'pulse 1s 0.2s infinite' }} />
              <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#9CA3AF', animation: 'pulse 1s 0.4s infinite' }} />
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>
      <div style={{ borderTop: '1px solid #E5E7EB', paddingTop: 12, display: 'flex', gap: 8, alignItems: 'flex-end' }}>
        <textarea
          ref={inputRef}
          value={input}
          onChange={e => setInput(e.target.value)}
          onKeyDown={handleKey}
          placeholder="Pergunte sobre qualquer assunto..."
          rows={1}
          style={{
            flex: 1, padding: '10px 14px', borderRadius: 22,
            border: '1.5px solid #D1D5DB', fontSize: 14,
            outline: 'none', resize: 'none', fontFamily: 'inherit',
            lineHeight: 1.4, maxHeight: 120, overflowY: 'auto',
            background: '#FAFAFA', color: '#111827',
          }}
        />
        <button
          onClick={send}
          disabled={!input.trim() || sending}
          style={{
            width: 40, height: 40, borderRadius: '50%', border: 'none',
            background: input.trim() && !sending ? BRAND : '#D1D5DB',
            color: '#fff', cursor: input.trim() && !sending ? 'pointer' : 'not-allowed',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            flexShrink: 0, transition: 'background 0.2s',
          }}
        >
          {sending ? <Loader2 size={16} style={{ animation: 'spin 1s linear infinite' }} /> : <Send size={16} />}
        </button>
      </div>
    </div>
  )
}

/* ── Shared style ───────────────────────────────────────────────────── */
const toolBtn = {
  display: 'flex', alignItems: 'center', justifyContent: 'center',
  width: 32, height: 32, borderRadius: 8, border: '1.5px solid #E5E7EB',
  background: '#fff', cursor: 'pointer', color: '#6B7280',
}

/* ── Main Page ──────────────────────────────────────────────────────── */
export function KnowledgeBase() {
  const navigate = useNavigate()
  const [activeTab, setActiveTab]   = useState('chat')
  const [nodes, setNodes]           = useState([])
  const [edges, setEdges]           = useState([])
  const [loading, setLoading]       = useState(false)
  const [selectedId, setSelectedId] = useState(null)

  const loadNodes = useCallback(async () => {
    setLoading(true)
    try {
      const res = await apiService.getKnowledgeNodes()
      if (res?.nodes) setNodes(res.nodes)
      if (res?.edges) setEdges(res.edges)
    } catch {
      // silent
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { loadNodes() }, [loadNodes])

  // Atualiza automaticamente quando outra aba salva novos nós
  useEffect(() => {
    let bc
    try {
      bc = new BroadcastChannel('orbi_knowledge')
      bc.onmessage = () => loadNodes()
    } catch {}
    return () => { try { bc?.close() } catch {} }
  }, [loadNodes])

  const handleDelete = async (id) => {
    try {
      await apiService.deleteKnowledgeNode(id)
      setNodes(prev => prev.filter(n => n.id !== id))
      setEdges(prev => prev.filter(e => e.source_id !== id && e.target_id !== id))
      if (selectedId === id) setSelectedId(null)
    } catch {
      // silent
    }
  }

  return (
    <div style={{ maxWidth: 900, margin: '0 auto', padding: '20px 16px', display: 'flex', flexDirection: 'column', height: 'calc(100vh - 80px)', minHeight: 0 }}>
      {/* header */}
      <div style={{ marginBottom: 14, flexShrink: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 4 }}>
          <Brain size={22} style={{ color: BRAND }} />
          <h1 style={{ margin: 0, fontSize: 20, fontWeight: 800, color: '#111827' }}>Base de Conhecimento</h1>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <p style={{ margin: 0, fontSize: 13, color: '#6B7280' }}>
            Converse com a IA e construa seu grafo pessoal de conceitos.
          </p>
          <button
            onClick={() => navigate('/english')}
            style={{
              display: 'inline-flex', alignItems: 'center', gap: 5,
              padding: '4px 10px', borderRadius: 20, border: '1.5px solid #E5E7EB',
              background: '#F9FAFB', color: '#6B7280', fontSize: 12, fontWeight: 600,
              cursor: 'pointer', whiteSpace: 'nowrap',
            }}
          >
            <BookMarked size={11} />
            English Cards
          </button>
        </div>
      </div>

      {/* tabs */}
      <div style={{
        display: 'flex', gap: 2, marginBottom: 14, flexShrink: 0,
        borderBottom: '1px solid #E5E7EB',
        overflowX: 'auto', scrollbarWidth: 'none',
      }}>
        {TABS.map(tab => {
          const Icon   = tab.icon
          const active = activeTab === tab.key
          return (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              style={{
                display: 'flex', alignItems: 'center', gap: 6,
                padding: '8px 16px', background: 'none', border: 'none',
                cursor: 'pointer', fontSize: 13.5, fontWeight: active ? 700 : 500,
                color: active ? BRAND : '#6B7280',
                borderBottom: active ? `2.5px solid ${BRAND}` : '2.5px solid transparent',
                marginBottom: -1, transition: 'color 0.15s',
                flexShrink: 0, whiteSpace: 'nowrap',
              }}
            >
              <Icon size={14} />
              {tab.label}
              {tab.key === 'nodes' && nodes.length > 0 && (
                <span style={{
                  background: active ? BRAND : '#E5E7EB',
                  color: active ? '#fff' : '#6B7280',
                  borderRadius: 20, fontSize: 10, fontWeight: 700,
                  padding: '1px 6px', marginLeft: 2,
                }}>{nodes.length}</span>
              )}
            </button>
          )
        })}
      </div>

      {/* content */}
      <div style={{ flex: 1, minHeight: 0, display: activeTab === 'chat' ? 'flex' : 'flex', flexDirection: 'column' }}>
        {activeTab === 'chat' && (
          <KnowledgeChat onNodesAdded={loadNodes} />
        )}
        {activeTab === 'nodes' && (
          <NodesTab
            nodes={nodes}
            edges={edges}
            loading={loading}
            selectedId={selectedId}
            onSelectId={setSelectedId}
            onDelete={handleDelete}
            onRefresh={loadNodes}
          />
        )}
        {activeTab === 'graph' && (
          <GraphTab
            nodes={nodes}
            edges={edges}
            selectedId={selectedId}
            onSelectId={setSelectedId}
          />
        )}
      </div>

      <style>{`
        @keyframes spin { to { transform: rotate(360deg) } }
        @keyframes pulse { 0%,100%{opacity:.4} 50%{opacity:1} }
      `}</style>
    </div>
  )
}

export default KnowledgeBase
