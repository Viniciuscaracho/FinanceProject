import { useState, useEffect, useRef, useCallback } from 'react'
import {
  Brain, Plus, Trash2, Loader2, Mic, MicOff, Moon, Dumbbell,
  StickyNote, MessageCircle, ChevronDown, ChevronUp,
  Pencil, Check, X, TrendingUp, Layers,
} from 'lucide-react'
import { toast } from 'sonner'
import { apiService } from '@/lib/api'
import { T } from '@/lib/tokens'
import { ChatPanel } from '@/components/coaching/ChatPanel'

const BRAND = '#4C60AA'

/* ─── helpers ─────────────────────────────────────────────────── */
function timeAgo(iso) {
  if (!iso) return ''
  const d = Math.floor((Date.now() - new Date(iso)) / 86400000)
  if (d === 0) return 'hoje'
  if (d === 1) return 'ontem'
  if (d < 7) return `${d}d atrás`
  return `${Math.floor(d / 7)}sem atrás`
}

function parseSono(str) {
  if (!str) return null
  const m = str.match(/(\d+([.,]\d+)?)/)
  return m ? parseFloat(m[1].replace(',', '.')) : null
}

/* ─── Section wrapper ──────────────────────────────────────────── */
function Section({ icon: Icon, title, children, defaultOpen = true }) {
  const [open, setOpen] = useState(defaultOpen)
  return (
    <div style={{ background: T.white, border: `1px solid ${T.border}`, borderRadius: 14, overflow: 'hidden' }}>
      <button
        onClick={() => setOpen(o => !o)}
        style={{
          width: '100%', display: 'flex', alignItems: 'center', gap: 10,
          padding: '14px 18px', border: 'none', background: 'transparent',
          cursor: 'pointer', fontFamily: 'inherit',
        }}
      >
        <Icon size={16} color={BRAND} />
        <span style={{ fontSize: 14, fontWeight: 700, color: T.text, flex: 1, textAlign: 'left' }}>{title}</span>
        {open ? <ChevronUp size={14} color={T.muted} /> : <ChevronDown size={14} color={T.muted} />}
      </button>
      {open && (
        <div style={{ padding: '0 18px 18px', borderTop: `1px solid ${T.border}`, paddingTop: 14 }}>
          {children}
        </div>
      )}
    </div>
  )
}

/* ─── Training Week Calendar ───────────────────────────────────── */
const WEEK_DAYS = ['seg', 'ter', 'qua', 'qui', 'sex', 'sab', 'dom']
const WEEK_LABELS = { seg: 'Seg', ter: 'Ter', qua: 'Qua', qui: 'Qui', sex: 'Sex', sab: 'Sáb', dom: 'Dom' }
// JS getDay(): 0=sun,1=mon...6=sat → map to our keys
const JS_DAY_MAP = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sab']

function WeekCalendar({ splitObj, modality }) {
  const todayKey = JS_DAY_MAP[new Date().getDay()]
  const [selected, setSelected] = useState(todayKey)

  const selectedContent = splitObj?.[selected]

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      {modality && (
        <div style={{ fontSize: 11, fontWeight: 700, color: BRAND, textTransform: 'uppercase', letterSpacing: '0.06em' }}>
          {modality}
        </div>
      )}

      {/* Strip de dias */}
      <div style={{ display: 'flex', width: '100%' }}>
        {WEEK_DAYS.map(day => {
          const hasTraining = Boolean(splitObj?.[day])
          const isToday     = day === todayKey
          const isSelected  = day === selected
          return (
            <button
              key={day}
              onClick={() => setSelected(day)}
              style={{
                flex: '1 1 0', minWidth: 0, display: 'flex', flexDirection: 'column',
                alignItems: 'center', gap: 5,
                padding: '9px 0', borderRadius: 8, border: 'none',
                background: isSelected ? BRAND : isToday ? `${BRAND}18` : 'transparent',
                cursor: 'pointer', WebkitTapHighlightColor: 'transparent',
                boxShadow: isToday && !isSelected ? `inset 0 0 0 1.5px ${BRAND}60` : 'none',
              }}
            >
              <span style={{
                fontSize: 10, fontWeight: 800,
                color: isSelected ? '#fff' : isToday ? BRAND : T.muted,
                textTransform: 'uppercase',
              }}>
                {day.slice(0, 1).toUpperCase()}
              </span>
              <div style={{
                width: 5, height: 5, borderRadius: '50%',
                background: isSelected ? 'rgba(255,255,255,0.75)'
                  : hasTraining ? BRAND
                  : T.border,
              }} />
            </button>
          )
        })}
      </div>

      {/* Cartão do dia selecionado */}
      <div style={{
        background: T.bg, borderRadius: 10,
        padding: '12px 14px',
        display: 'flex', alignItems: 'flex-start', gap: 10,
      }}>
        <div style={{
          width: 32, height: 32, borderRadius: 8, flexShrink: 0,
          background: selectedContent ? `${BRAND}18` : T.border + '40',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
        }}>
          <Dumbbell size={15} color={selectedContent ? BRAND : T.muted} />
        </div>
        <div>
          <div style={{ fontSize: 11, fontWeight: 700, color: BRAND, textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 3 }}>
            {WEEK_LABELS[selected]}{selected === todayKey ? ' · hoje' : ''}
          </div>
          <div style={{ fontSize: 14, fontWeight: selectedContent ? 600 : 400, color: selectedContent ? T.text : T.muted, lineHeight: 1.4 }}>
            {selectedContent || 'Descanso'}
          </div>
        </div>
      </div>
    </div>
  )
}

/* ─── Visão Geral ──────────────────────────────────────────────── */
function OverviewSection({ events }) {
  const recent = events.slice(0, 14)

  // Sono médio
  const sonoVals = recent.map(e => parseSono(e.sono)).filter(Boolean)
  const sonoAvg = sonoVals.length ? (sonoVals.reduce((a, b) => a + b, 0) / sonoVals.length).toFixed(1) : null

  // Frequência de treino (eventos com carga nas últimas 2 semanas)
  const trainDays = recent.filter(e => e.carga).length

  // Próxima ação mais recente
  const nextAction = events.find(e => e.proxima_acao)?.proxima_acao

  // Divisão de treino: pega o extras.divisao_treino mais recente
  const splitEntry = events.find(e => e.extras?.divisao_treino)
  const rawSplit   = splitEntry?.extras?.divisao_treino
  const splitObj   = rawSplit && typeof rawSplit === 'object' ? rawSplit : null
  const currentModality = splitEntry?.extras?.modalidade

  const Stat = ({ label, value, unit }) => (
    <div style={{
      background: T.bg, borderRadius: 10, padding: '12px 14px',
      display: 'flex', flexDirection: 'column', gap: 2, flex: 1, minWidth: 80,
    }}>
      <span style={{ fontSize: 11, color: T.muted, fontWeight: 500 }}>{label}</span>
      <span style={{ fontSize: 20, fontWeight: 800, color: T.text, lineHeight: 1 }}>
        {value ?? '—'}
        {value && unit && <span style={{ fontSize: 11, fontWeight: 500, color: T.muted, marginLeft: 2 }}>{unit}</span>}
      </span>
    </div>
  )

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      {/* Stats */}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <Stat label="Sono médio (14d)" value={sonoAvg} unit="h" />
        <Stat label="Treinos (14d)" value={trainDays || null} unit="dias" />
      </div>

      {/* Calendário semanal da divisão */}
      {splitObj && (
        <div style={{
          background: `${BRAND}08`, border: `1px solid ${BRAND}25`,
          borderRadius: 12, padding: '12px 14px',
        }}>
          <div style={{ fontSize: 11, fontWeight: 600, color: BRAND, marginBottom: 10, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
            Divisão semanal
          </div>
          <WeekCalendar splitObj={splitObj} modality={currentModality} />
        </div>
      )}

      {/* Próxima ação */}
      {nextAction && (
        <div style={{
          background: '#FFF8E1', border: '1px solid #FFD54F',
          borderRadius: 10, padding: '10px 14px',
        }}>
          <div style={{ fontSize: 11, fontWeight: 600, color: '#F57F17', marginBottom: 2, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
            Próxima ação
          </div>
          <div style={{ fontSize: 12.5, color: T.text }}>{nextAction}</div>
        </div>
      )}

      {events.length === 0 && (
        <p style={{ margin: 0, fontSize: 13, color: T.muted }}>
          Nenhum registro ainda. Adicione entradas para ver sua visão geral.
        </p>
      )}
    </div>
  )
}

/* ─── EventRow (com edição inline) ────────────────────────────── */
function EventRow({ event, onDelete, onUpdate }) {
  const [editing, setEditing]   = useState(false)
  const [draft,   setDraft]     = useState(event.raw_input || event.observacao || '')
  const [saving,  setSaving]    = useState(false)

  const handleSave = async () => {
    if (!draft.trim()) return
    setSaving(true)
    try {
      const res = await apiService.updateMyTimelineEvent(event.id, draft.trim())
      onUpdate(res.event)
      setEditing(false)
    } catch {
      toast.error('Erro ao salvar')
    } finally {
      setSaving(false)
    }
  }

  const handleCancel = () => {
    setDraft(event.raw_input || event.observacao || '')
    setEditing(false)
  }

  return (
    <div style={{
      border: `1px solid ${T.border}`, borderRadius: 10, padding: '10px 12px',
      display: 'flex', gap: 10, alignItems: 'flex-start',
    }}>
      <div style={{ flex: 1, minWidth: 0 }}>
        {/* Tags */}
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 4 }}>
          {event.sono && (
            <span style={{ fontSize: 11, display: 'flex', alignItems: 'center', gap: 3, color: T.muted }}>
              <Moon size={11} /> {event.sono}
            </span>
          )}
          {event.carga && (
            <span style={{ fontSize: 11, display: 'flex', alignItems: 'center', gap: 3, color: T.muted }}>
              <Dumbbell size={11} /> {event.carga}
            </span>
          )}
        </div>

        {/* Corpo: modo edição ou leitura */}
        {editing ? (
          <textarea
            value={draft}
            onChange={e => setDraft(e.target.value)}
            autoFocus
            rows={3}
            style={{
              width: '100%', boxSizing: 'border-box',
              border: `1.5px solid ${BRAND}`, borderRadius: 8,
              padding: '7px 10px', fontSize: 12.5, fontFamily: 'inherit',
              outline: 'none', resize: 'vertical', color: T.text, background: T.bg,
            }}
          />
        ) : (
          <p style={{ margin: 0, fontSize: 12.5, color: T.text, lineHeight: 1.5 }}>
            {event.observacao || event.raw_input}
          </p>
        )}

        <p style={{ margin: '4px 0 0', fontSize: 11, color: T.muted }}>{timeAgo(event.created_at)}</p>
      </div>

      {/* Ações */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 4, flexShrink: 0 }}>
        {editing ? (
          <>
            <button
              onClick={handleSave}
              disabled={saving}
              style={{ background: 'none', border: 'none', cursor: 'pointer', color: BRAND, padding: 2 }}
            >
              {saving ? <Loader2 size={13} style={{ animation: 'spin 1s linear infinite' }} /> : <Check size={13} />}
            </button>
            <button
              onClick={handleCancel}
              style={{ background: 'none', border: 'none', cursor: 'pointer', color: T.muted, padding: 2 }}
            >
              <X size={13} />
            </button>
          </>
        ) : (
          <>
            <button
              onClick={() => setEditing(true)}
              style={{ background: 'none', border: 'none', cursor: 'pointer', color: T.muted, padding: 2 }}
            >
              <Pencil size={13} />
            </button>
            <button
              onClick={() => onDelete(event.id)}
              style={{ background: 'none', border: 'none', cursor: 'pointer', color: T.muted, padding: 2 }}
            >
              <Trash2 size={13} />
            </button>
          </>
        )}
      </div>
    </div>
  )
}

/* ─── Main component ───────────────────────────────────────────── */
export function PersonalDashboard() {
  const [events,        setEvents]        = useState([])
  const [loading,       setLoading]       = useState(true)
  const [input,         setInput]         = useState('')
  const [saving,        setSaving]        = useState(false)
  const [isRecording,   setIsRecording]   = useState(false)
  const [isTranscribing, setIsTranscribing] = useState(false)

  const mediaRecorderRef = useRef(null)
  const audioChunksRef   = useRef([])

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const evRes = await apiService.getMyTimeline()
      setEvents(evRes.events ?? [])
    } catch {
      toast.error('Erro ao carregar dados')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  const handleAddEvent = async () => {
    if (!input.trim()) return
    setSaving(true)
    try {
      const res = await apiService.createMyTimelineEvent(input.trim())
      setEvents(prev => [res.event, ...prev])
      setInput('')
    } catch {
      toast.error('Erro ao salvar registro')
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (id) => {
    try {
      await apiService.deleteMyTimelineEvent(id)
      setEvents(prev => prev.filter(e => e.id !== id))
    } catch {
      toast.error('Erro ao apagar registro')
    }
  }

  const handleUpdate = (updated) => {
    setEvents(prev => prev.map(e => e.id === updated.id ? updated : e))
  }

  const toggleRecording = async () => {
    if (isRecording) { mediaRecorderRef.current?.stop(); return }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      audioChunksRef.current = []
      const mimeType = MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : 'audio/mp4'
      const recorder = new MediaRecorder(stream, { mimeType })
      recorder.ondataavailable = e => { if (e.data.size > 0) audioChunksRef.current.push(e.data) }
      recorder.onstop = async () => {
        stream.getTracks().forEach(t => t.stop())
        setIsRecording(false)
        const blob = new Blob(audioChunksRef.current, { type: mimeType })
        if (!blob.size) return
        setIsTranscribing(true)
        try {
          const res = await apiService.createMyAudioNote(blob)
          setEvents(prev => [res.event, ...prev])
          toast.success('Áudio transcrito e salvo')
        } catch { toast.error('Erro ao transcrever áudio') }
        finally { setIsTranscribing(false) }
      }
      mediaRecorderRef.current = recorder
      recorder.start()
      setIsRecording(true)
    } catch { toast.error('Acesso ao microfone negado') }
  }

  if (loading) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: 200 }}>
        <Loader2 size={24} color={BRAND} style={{ animation: 'spin 1s linear infinite' }} />
      </div>
    )
  }

  return (
    <div style={{ maxWidth: 680, margin: '0 auto', padding: '20px 16px', display: 'flex', flexDirection: 'column', gap: 16 }}>

      {/* Header */}
      <div>
        <h1 style={{ margin: 0, fontSize: 22, fontWeight: 800, color: T.text }}>Meu Diário</h1>
        <p style={{ margin: '4px 0 0', fontSize: 13, color: T.muted }}>{events.length} registros</p>
      </div>

      {/* Visão Geral */}
      <Section icon={TrendingUp} title="Visão Geral" defaultOpen={true}>
        <OverviewSection events={events} />
      </Section>

      {/* Chat */}
      <Section icon={MessageCircle} title="Chat com IA" defaultOpen={false}>
        <div style={{ height: 420 }}>
          <ChatPanel contactId="me" />
        </div>
      </Section>

      {/* Novo registro */}
      <Section icon={StickyNote} title="Novo registro" defaultOpen={true}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <textarea
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter' && e.metaKey) handleAddEvent() }}
            placeholder="Como foi o treino? Sono? Sensações..."
            rows={3}
            style={{
              width: '100%', boxSizing: 'border-box',
              border: `1px solid ${T.border}`, borderRadius: 10,
              padding: '10px 12px', fontSize: 13.5, fontFamily: 'inherit',
              outline: 'none', resize: 'vertical', color: T.text, background: T.bg,
            }}
            onFocus={e => { e.target.style.borderColor = BRAND }}
            onBlur={e => { e.target.style.borderColor = T.border }}
          />
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              onClick={toggleRecording}
              disabled={saving}
              style={{
                display: 'flex', alignItems: 'center', gap: 6,
                padding: '7px 14px', borderRadius: 8, border: 'none',
                background: isRecording ? '#EF5350' : T.chip,
                color: isRecording ? '#fff' : BRAND,
                fontSize: 12.5, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit',
              }}
            >
              {isTranscribing
                ? <><Loader2 size={13} style={{ animation: 'spin 1s linear infinite' }} /> Transcrevendo…</>
                : isRecording
                  ? <><MicOff size={13} /> Parar</>
                  : <><Mic size={13} /> Voz</>}
            </button>
            <button
              onClick={handleAddEvent}
              disabled={saving || !input.trim()}
              style={{
                display: 'flex', alignItems: 'center', gap: 6,
                padding: '7px 14px', borderRadius: 8, border: 'none',
                background: (!input.trim() || saving) ? T.chip : BRAND,
                color: (!input.trim() || saving) ? T.muted : '#fff',
                fontSize: 12.5, fontWeight: 700,
                cursor: (!input.trim() || saving) ? 'default' : 'pointer',
                fontFamily: 'inherit',
              }}
            >
              {saving ? <Loader2 size={13} style={{ animation: 'spin 1s linear infinite' }} /> : <Plus size={13} />}
              {saving ? 'Salvando…' : 'Salvar'}
            </button>
          </div>
        </div>
      </Section>

      {/* Histórico */}
      <Section icon={Brain} title="Histórico" defaultOpen={true}>
        {events.length === 0
          ? <p style={{ margin: 0, fontSize: 13, color: T.muted }}>Nenhum registro ainda.</p>
          : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {events.map(e => (
                <EventRow key={e.id} event={e} onDelete={handleDelete} onUpdate={handleUpdate} />
              ))}
            </div>
          )
        }
      </Section>
    </div>
  )
}
