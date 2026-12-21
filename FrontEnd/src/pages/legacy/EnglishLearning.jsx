import { useState, useEffect, useCallback, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { BookOpen, Plus, X, Link, FileText, ChevronDown, ChevronUp, RotateCcw, Check, Trash2, Loader2, BookMarked, AlertCircle, MessageSquare, Send, Bot, User, Mic, MicOff, Volume2, VolumeX, Network } from 'lucide-react'
import { apiService } from '@/lib/api'

/* ── Paleta de tipos de card ─────────────────────────────────────────── */
const TYPE_CONFIG = {
  vocabulary: { label: 'Vocabulary',  color: '#3B82F6', bg: '#EFF6FF', border: '#BFDBFE', icon: BookOpen },
  mistake:    { label: 'Avoid',       color: '#EF4444', bg: '#FEF2F2', border: '#FECACA', icon: AlertCircle },
  phrase:     { label: 'Phrase',      color: '#10B981', bg: '#ECFDF5', border: '#A7F3D0', icon: MessageSquare },
}

const TABS = [
  { key: 'chat',       label: 'Chat' },
  { key: 'all',        label: 'All' },
  { key: 'vocabulary', label: 'Vocabulary' },
  { key: 'mistake',    label: 'Avoid' },
  { key: 'phrase',     label: 'Phrases' },
  { key: 'review',     label: 'Review' },
]

/* ── Card flip individual ────────────────────────────────────────────── */
function FlashCard({ card, onDelete, reviewMode, onReview }) {
  const [flipped, setFlipped] = useState(false)
  const cfg = TYPE_CONFIG[card.card_type] || TYPE_CONFIG.vocabulary
  const Icon = cfg.icon

  const handleReview = (status, e) => {
    e.stopPropagation()
    onReview(card.id, status)
  }

  return (
    <div
      onClick={() => setFlipped(f => !f)}
      style={{
        cursor: 'pointer',
        borderRadius: 14,
        border: `1.5px solid ${flipped ? cfg.border : '#E5E7EB'}`,
        background: flipped ? cfg.bg : '#FFFFFF',
        padding: '18px 16px',
        minHeight: 140,
        display: 'flex',
        flexDirection: 'column',
        gap: 10,
        transition: 'border-color 0.2s, background 0.2s, box-shadow 0.2s',
        boxShadow: flipped ? `0 0 0 3px ${cfg.border}` : '0 1px 3px rgba(0,0,0,0.06)',
        position: 'relative',
        userSelect: 'none',
      }}
    >
      {/* type badge */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <span style={{
          display: 'inline-flex', alignItems: 'center', gap: 4,
          fontSize: 10, fontWeight: 700, letterSpacing: 0.5,
          color: cfg.color, textTransform: 'uppercase',
        }}>
          <Icon size={10} />
          {cfg.label}
        </span>
        <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
          {card.status === 'known' && (
            <span style={{ fontSize: 10, color: '#10B981', fontWeight: 600 }}>✓ Known</span>
          )}
          <button
            onClick={e => { e.stopPropagation(); onDelete(card.id) }}
            style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 2, color: '#9CA3AF', lineHeight: 0 }}
          >
            <Trash2 size={12} />
          </button>
        </div>
      </div>

      {/* front / back */}
      <div style={{ flex: 1 }}>
        {!flipped ? (
          <p style={{ margin: 0, fontSize: 15, fontWeight: 600, color: '#111827', lineHeight: 1.4 }}>
            {card.front}
          </p>
        ) : (
          <div>
            <p style={{ margin: '0 0 8px', fontSize: 14, color: '#374151', lineHeight: 1.5 }}>
              {card.back}
            </p>
            {card.example && (
              <p style={{ margin: 0, fontSize: 12.5, color: '#6B7280', fontStyle: 'italic', lineHeight: 1.5, borderLeft: `3px solid ${cfg.border}`, paddingLeft: 8 }}>
                "{card.example}"
              </p>
            )}
          </div>
        )}
      </div>

      {/* flip hint */}
      {!flipped && (
        <p style={{ margin: 0, fontSize: 11, color: '#9CA3AF' }}>Tap to reveal →</p>
      )}

      {/* review buttons (only when flipped and in review mode) */}
      {reviewMode && flipped && (
        <div style={{ display: 'flex', gap: 8, marginTop: 4 }} onClick={e => e.stopPropagation()}>
          <button onClick={e => handleReview('learning', e)} style={{
            flex: 1, padding: '6px 0', borderRadius: 8, border: '1.5px solid #FCA5A5',
            background: '#FFF', color: '#EF4444', fontSize: 12, fontWeight: 600, cursor: 'pointer',
          }}>
            Still learning
          </button>
          <button onClick={e => handleReview('known', e)} style={{
            flex: 1, padding: '6px 0', borderRadius: 8, border: '1.5px solid #6EE7B7',
            background: '#FFF', color: '#10B981', fontSize: 12, fontWeight: 600, cursor: 'pointer',
          }}>
            Got it! ✓
          </button>
        </div>
      )}
    </div>
  )
}

/* ── Import form ─────────────────────────────────────────────────────── */
function ImportForm({ onImported }) {
  const [url, setUrl]         = useState('')
  const [text, setText]       = useState('')
  const [mode, setMode]       = useState('paste')  // 'paste' | 'url'
  const [loading, setLoading] = useState(false)
  const [error, setError]     = useState(null)

  const submit = async () => {
    setError(null)
    setLoading(true)
    try {
      const payload = mode === 'url'
        ? { url: url.trim() }
        : { raw_text: text.trim() }

      const res = await apiService.request('/english/sessions', {
        method: 'POST',
        body: JSON.stringify(payload),
      })
      onImported(res.cards || [])
      setUrl('')
      setText('')
    } catch (e) {
      setError(e?.response?.data?.error || 'Erro ao importar conversa')
    } finally {
      setLoading(false)
    }
  }

  const canSubmit = mode === 'url' ? url.trim().length > 10 : text.trim().length > 50

  return (
    <div style={{
      background: '#F9FAFB',
      border: '1.5px solid #E5E7EB',
      borderRadius: 14,
      padding: '18px 20px',
      marginBottom: 24,
    }}>
      <p style={{ margin: '0 0 14px', fontWeight: 700, fontSize: 14, color: '#111827' }}>
        Import a ChatGPT conversation
      </p>

      {/* mode toggle */}
      <div style={{ display: 'flex', gap: 0, marginBottom: 14, border: '1.5px solid #E5E7EB', borderRadius: 10, overflow: 'hidden', width: 'fit-content' }}>
        {[{ key: 'paste', label: 'Paste text', icon: FileText }, { key: 'url', label: 'Share URL', icon: Link }].map(opt => (
          <button key={opt.key} onClick={() => setMode(opt.key)} style={{
            display: 'flex', alignItems: 'center', gap: 6,
            padding: '6px 14px', border: 'none', cursor: 'pointer', fontSize: 12.5, fontWeight: 600,
            background: mode === opt.key ? '#111827' : '#fff',
            color:      mode === opt.key ? '#fff' : '#6B7280',
            transition: 'background 0.15s, color 0.15s',
          }}>
            <opt.icon size={12} />
            {opt.label}
          </button>
        ))}
      </div>

      {mode === 'url' ? (
        <>
          <p style={{ margin: '0 0 8px', fontSize: 12, color: '#F59E0B' }}>
            ⚠️ O ChatGPT renderiza via JavaScript — a extração por URL pode falhar. Se der erro, use "Paste text".
          </p>
          <input
            value={url}
            onChange={e => setUrl(e.target.value)}
            placeholder="https://chatgpt.com/share/..."
          style={{
            width: '100%', boxSizing: 'border-box',
            padding: '9px 12px', borderRadius: 9, border: '1.5px solid #D1D5DB',
            fontSize: 13, color: '#111827', background: '#fff',
            outline: 'none', marginBottom: 10,
          }}
        />
        </>
      ) : (
        <textarea
          value={text}
          onChange={e => setText(e.target.value)}
          placeholder="Cole aqui a conversa do ChatGPT. No ChatGPT: selecione tudo (Ctrl+A na conversa) e copie. Ou abra a conversa, clique com botão direito → 'Selecionar Tudo' → Copiar."
          rows={6}
          style={{
            width: '100%', boxSizing: 'border-box',
            padding: '9px 12px', borderRadius: 9, border: '1.5px solid #D1D5DB',
            fontSize: 13, color: '#111827', background: '#fff',
            outline: 'none', resize: 'vertical', fontFamily: 'inherit', marginBottom: 10,
          }}
        />
      )}

      {error && (
        <p style={{ margin: '0 0 10px', fontSize: 12.5, color: '#EF4444' }}>{error}</p>
      )}

      <button
        onClick={submit}
        disabled={!canSubmit || loading}
        style={{
          display: 'flex', alignItems: 'center', gap: 6,
          padding: '8px 18px', borderRadius: 9, border: 'none',
          background: canSubmit && !loading ? '#111827' : '#D1D5DB',
          color: '#fff', fontWeight: 700, fontSize: 13, cursor: canSubmit && !loading ? 'pointer' : 'not-allowed',
        }}
      >
        {loading ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} />}
        {loading ? 'Extracting cards...' : 'Extract cards'}
      </button>
    </div>
  )
}

/* ── Stats row ───────────────────────────────────────────────────────── */
function Stats({ cards }) {
  const stats = [
    { label: 'Total cards',  value: cards.length,                                    color: '#111827' },
    { label: 'Vocabulary',   value: cards.filter(c => c.card_type === 'vocabulary').length, color: '#3B82F6' },
    { label: 'Avoid',        value: cards.filter(c => c.card_type === 'mistake').length,    color: '#EF4444' },
    { label: 'Phrases',      value: cards.filter(c => c.card_type === 'phrase').length,     color: '#10B981' },
    { label: 'Known',        value: cards.filter(c => c.status === 'known').length,         color: '#6B7280' },
  ]
  return (
    <div style={{ display: 'flex', gap: 12, marginBottom: 20, flexWrap: 'wrap' }}>
      {stats.map(s => (
        <div key={s.label} style={{
          background: '#F9FAFB', border: '1px solid #E5E7EB', borderRadius: 10,
          padding: '10px 16px', minWidth: 80, textAlign: 'center',
        }}>
          <p style={{ margin: 0, fontSize: 20, fontWeight: 800, color: s.color }}>{s.value}</p>
          <p style={{ margin: 0, fontSize: 10.5, color: '#9CA3AF', fontWeight: 600, marginTop: 2 }}>{s.label}</p>
        </div>
      ))}
    </div>
  )
}

/* ── Waveform canvas (Web Audio API) ────────────────────────────────── */
function Waveform({ analyserRef }) {
  const canvasRef = useRef(null)
  const rafRef    = useRef(null)

  useEffect(() => {
    const canvas  = canvasRef.current
    const ctx     = canvas.getContext('2d')
    const analyser = analyserRef.current
    if (!analyser) return

    const BAR_COUNT = 48
    const dataArr   = new Uint8Array(analyser.frequencyBinCount)

    const draw = () => {
      rafRef.current = requestAnimationFrame(draw)
      analyser.getByteFrequencyData(dataArr)

      const W = canvas.width
      const H = canvas.height
      ctx.clearRect(0, 0, W, H)

      const barW  = (W / BAR_COUNT) * 0.6
      const gap   = (W / BAR_COUNT) * 0.4
      const step  = Math.floor(dataArr.length / BAR_COUNT)

      for (let i = 0; i < BAR_COUNT; i++) {
        const val    = dataArr[i * step] / 255
        const barH   = Math.max(3, val * H * 0.85)
        const x      = i * (barW + gap) + gap / 2
        const y      = (H - barH) / 2
        const alpha  = 0.5 + val * 0.5

        ctx.fillStyle = `rgba(99,102,241,${alpha})`
        ctx.beginPath()
        if (ctx.roundRect) ctx.roundRect(x, y, barW, barH, 3)
        else ctx.rect(x, y, barW, barH)
        ctx.fill()
      }
    }
    draw()
    return () => cancelAnimationFrame(rafRef.current)
  }, [analyserRef])

  return (
    <canvas
      ref={canvasRef}
      width={480}
      height={56}
      style={{ width: '100%', height: 56, borderRadius: 10 }}
    />
  )
}

/* ── English chat ────────────────────────────────────────────────────── */
function EnglishChat({ onCorrectionsAdded }) {
  const [messages, setMessages] = useState([
    { role: 'assistant', content: "Hey! I'm your English coach. Let's practice — tell me what's on your mind, or ask me anything." }
  ])
  const [input, setInput]         = useState('')
  const [sending, setSending]     = useState(false)
  const [listening, setListening]   = useState(false)
  const [interim, setInterim]       = useState('')
  const [autoSpeak, setAutoSpeak]   = useState(true)
  const [speakingIdx, setSpeakingIdx] = useState(null)
  const [showMicGuide, setShowMicGuide] = useState(false)

  const bottomRef      = useRef(null)
  const inputRef       = useRef(null)
  const recognitionRef = useRef(null)
  const streamRef      = useRef(null)
  const audioCtxRef    = useRef(null)
  const analyserRef    = useRef(null)
  const finalRef       = useRef('')
  const listeningRef   = useRef(false)   // ref para evitar stale closure no onend
  const messagesRef    = useRef(messages)
  const ttsAudioRef    = useRef(null)    // Audio element atual do ElevenLabs TTS
  messagesRef.current  = messages

  const setListeningState = (val) => {
    listeningRef.current = val
    setListening(val)
  }

  const stopTts = () => {
    if (ttsAudioRef.current) {
      ttsAudioRef.current.pause()
      ttsAudioRef.current = null
    }
    setSpeakingIdx(null)
  }

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  useEffect(() => () => {
    stopTts()
    stopAudio()
    recognitionRef.current?.abort()
  }, [])

  const stopAudio = () => {
    streamRef.current?.getTracks().forEach(t => t.stop())
    audioCtxRef.current?.close()
    streamRef.current  = null
    audioCtxRef.current = null
    analyserRef.current = null
  }

  /* ── TTS (ElevenLabs via backend) ── */
  const speak = useCallback(async (text, idx) => {
    stopTts()
    if (speakingIdx === idx) return  // segundo clique = parar (já parou acima)

    const clean = text.replace(/[*_`~#]/g, '').trim()
    if (!clean) return

    setSpeakingIdx(idx)
    try {
      const res = await fetch(`${apiService.baseURL}/english/tts`, {
        method: 'POST',
        headers: apiService.getHeaders(),
        body: JSON.stringify({ text: clean }),
      })
      if (!res.ok) throw new Error('tts failed')
      const blob  = await res.blob()
      const url   = URL.createObjectURL(blob)
      const audio = new Audio(url)
      ttsAudioRef.current = audio
      audio.onended = () => { URL.revokeObjectURL(url); setSpeakingIdx(null) }
      audio.onerror = () => { URL.revokeObjectURL(url); setSpeakingIdx(null) }
      audio.play()
    } catch {
      setSpeakingIdx(null)
    }
  }, [speakingIdx])

  /* ── Send ── */
  const send = useCallback(async (textOverride) => {
    const text = (textOverride ?? input).trim()
    if (!text || sending) return

    setMessages(prev => [...prev, { role: 'user', content: text }])
    setInput('')
    setSending(true)
    stopTts()

    try {
      const history = messagesRef.current.slice(1)
      const res = await apiService.request('/english/messages', {
        method: 'POST',
        body: JSON.stringify({ message: text, history }),
      })
      if (res?.reply) {
        setMessages(prev => {
          const next = [...prev, { role: 'assistant', content: res.reply }]
          if (autoSpeak) setTimeout(() => speak(res.reply, next.length - 1), 100)
          return next
        })
        if (res.corrections_saved > 0) {
          setMessages(prev => [...prev, {
            role: 'system',
            content: `📌 ${res.corrections_saved} item${res.corrections_saved > 1 ? 's' : ''} saved to your cards`,
          }])
          onCorrectionsAdded?.()
          try { new BroadcastChannel('orbi_english_cards').postMessage(1) } catch {}
        }
        if (res.nodes_saved > 0) {
          setMessages(prev => [...prev, {
            role: 'system',
            content: `🧠 ${res.nodes_saved} concept${res.nodes_saved > 1 ? 's' : ''} saved to your knowledge base`,
          }])
          try { new BroadcastChannel('orbi_knowledge').postMessage(1) } catch {}
        }
      }
    } catch {
      setMessages(prev => [...prev, { role: 'assistant', content: '⚠️ Could not reach the agent. Try again.' }])
    } finally {
      setSending(false)
      setTimeout(() => inputRef.current?.focus(), 50)
    }
  }, [input, sending, autoSpeak, speak])

  /* ── Start recording ── */
  const startListening = () => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition
    if (!SR) { alert('Use Chrome for voice input.'); return }

    stopTts()
    finalRef.current = ''
    setInterim('')
    setListeningState(true)

    // SpeechRecognition deve ser iniciado de forma síncrona no contexto do gesto
    // (qualquer await antes de rec.start() remove o user-gesture context no Chrome)
    const rec          = new SR()
    rec.lang           = 'en-US'
    rec.continuous     = true
    rec.interimResults = true
    recognitionRef.current = rec

    rec.onresult = (e) => {
      let fin = ''
      let tmp = ''
      for (let i = 0; i < e.results.length; i++) {
        if (e.results[i].isFinal) fin += e.results[i][0].transcript + ' '
        else tmp += e.results[i][0].transcript
      }
      finalRef.current = fin
      setInterim(tmp)
    }

    // Chrome para continuous recognition após ~60s — reinicia silenciosamente
    rec.onend = () => {
      if (recognitionRef.current === rec && listeningRef.current) {
        try { rec.start() } catch { /* já parado */ }
      }
    }

    rec.onerror = (e) => {
      if (e.error === 'not-allowed') {
        setListeningState(false)
        stopAudio()
        recognitionRef.current = null
        setShowMicGuide(true)
      }
      // outros erros (network, aborted) são ignorados
    }

    try { rec.start() } catch { /* permission error já tratado no onerror */ }

    // Web Audio API para waveform — após rec.start(), sem bloquear o gesto
    navigator.mediaDevices.getUserMedia({ audio: true })
      .then(stream => {
        streamRef.current = stream
        const ctx = new AudioContext()
        audioCtxRef.current = ctx
        const analyser = ctx.createAnalyser()
        analyser.fftSize = 256
        ctx.createMediaStreamSource(stream).connect(analyser)
        analyserRef.current = analyser
      })
      .catch(() => { /* sem waveform, recognition já está rodando */ })
  }

  /* ── Stop recording ── */
  const stopListening = (confirm = true) => {
    recognitionRef.current?.abort()
    recognitionRef.current = null
    stopAudio()
    setListeningState(false)
    setInterim('')

    if (confirm) {
      const text = (finalRef.current + interim).trim()
      finalRef.current = ''
      if (text) send(text)
    } else {
      finalRef.current = ''
    }
  }

  const onKey = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send() }
  }

  const fullTranscript = (finalRef.current + interim).trim()

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: 'calc(100vh - 220px)', minHeight: 400 }}>

      {/* toolbar */}
      <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 12 }}>
        <button
          onClick={() => { setAutoSpeak(s => !s); stopTts() }}
          style={{
            display: 'flex', alignItems: 'center', gap: 5,
            padding: '5px 11px', borderRadius: 8, border: '1px solid #E5E7EB',
            background: autoSpeak ? '#ECFDF5' : '#F9FAFB',
            color: autoSpeak ? '#065F46' : '#9CA3AF',
            fontSize: 12, fontWeight: 600, cursor: 'pointer',
          }}
        >
          {autoSpeak ? <Volume2 size={13} /> : <VolumeX size={13} />}
          {autoSpeak ? 'Auto-speak on' : 'Auto-speak off'}
        </button>
      </div>

      {/* message list */}
      <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 16, paddingRight: 4 }}>
        {messages.map((msg, i) => {
          if (msg.role === 'system') return (
            <div key={i} style={{ display: 'flex', justifyContent: 'center' }}>
              <span style={{ fontSize: 11, color: '#6B7280', background: '#F3F4F6', borderRadius: 8, padding: '3px 10px' }}>
                {msg.content}
              </span>
            </div>
          )
          const isUser    = msg.role === 'user'
          const isSpeaking = speakingIdx === i
          return (
            <div key={i} style={{ display: 'flex', gap: 10, alignItems: 'flex-start', flexDirection: isUser ? 'row-reverse' : 'row' }}>
              <div style={{ width: 30, height: 30, borderRadius: '50%', flexShrink: 0, background: isUser ? '#111827' : '#F3F4F6', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                {isUser ? <User size={14} color="#fff" /> : <Bot size={14} color="#6B7280" />}
              </div>
              <div style={{ maxWidth: '75%', display: 'flex', flexDirection: 'column', gap: 4, alignItems: isUser ? 'flex-end' : 'flex-start' }}>
                <div style={{ background: isUser ? '#111827' : '#F9FAFB', color: isUser ? '#fff' : '#111827', border: isUser ? 'none' : '1px solid #E5E7EB', borderRadius: isUser ? '14px 4px 14px 14px' : '4px 14px 14px 14px', padding: '10px 14px', fontSize: 14, lineHeight: 1.6, whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
                  {msg.content}
                </div>
                {!isUser && (
                  <button onClick={() => speak(msg.content, i)} style={{ display: 'flex', alignItems: 'center', gap: 4, border: 'none', background: 'none', cursor: 'pointer', padding: '2px 4px', borderRadius: 6, fontSize: 11, fontWeight: 600, color: isSpeaking ? '#10B981' : '#9CA3AF' }}>
                    {isSpeaking ? <><VolumeX size={11} /> Stop</> : <><Volume2 size={11} /> Listen</>}
                  </button>
                )}
              </div>
            </div>
          )
        })}
        {sending && (
          <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
            <div style={{ width: 30, height: 30, borderRadius: '50%', flexShrink: 0, background: '#F3F4F6', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Bot size={14} color="#6B7280" />
            </div>
            <div style={{ background: '#F9FAFB', border: '1px solid #E5E7EB', borderRadius: '4px 14px 14px 14px', padding: '10px 14px' }}>
              <Loader2 size={14} color="#9CA3AF" style={{ animation: 'spin 1s linear infinite' }} />
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* ── guia de permissão de mic ── */}
      {showMicGuide && (
        <div style={{ background: '#FFF7ED', border: '1.5px solid #FED7AA', borderRadius: 14, padding: '16px 18px', marginBottom: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 }}>
            <p style={{ margin: 0, fontWeight: 700, fontSize: 14, color: '#92400E' }}>🎤 Microfone bloqueado</p>
            <button onClick={() => setShowMicGuide(false)} style={{ border: 'none', background: 'none', cursor: 'pointer', color: '#D97706', padding: 0 }}><X size={16} /></button>
          </div>
          <ol style={{ margin: '0 0 14px', paddingLeft: 18, fontSize: 13, color: '#78350F', lineHeight: 1.8 }}>
            <li>Clique no <strong>cadeado 🔒</strong> na barra de endereço do Chrome</li>
            <li>Selecione <strong>"Configurações do site"</strong></li>
            <li>Em <strong>Microfone</strong>, mude para <strong>"Permitir"</strong></li>
            <li>Recarregue a página</li>
          </ol>
          <button
            onClick={() => window.location.reload()}
            style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '7px 14px', borderRadius: 9, border: 'none', background: '#D97706', color: '#fff', fontSize: 13, fontWeight: 700, cursor: 'pointer' }}
          >
            Recarregar página
          </button>
        </div>
      )}

      {/* ── input area ── */}
      <div style={{ marginTop: 16, borderTop: '1.5px solid #F3F4F6', paddingTop: 16 }}>
        {listening ? (
          /* ── Voice recording UI ── */
          <div style={{ background: '#F5F3FF', border: '1.5px solid #C4B5FD', borderRadius: 16, padding: '14px 16px' }}>
            {/* waveform */}
            <Waveform analyserRef={analyserRef} />

            {/* transcript preview */}
            <p style={{ margin: '10px 0 12px', fontSize: 14, color: fullTranscript ? '#4C1D95' : '#A78BFA', minHeight: 20, lineHeight: 1.5 }}>
              {fullTranscript || 'Listening… speak now'}
            </p>

            {/* confirm / cancel */}
            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
              <button
                onClick={() => stopListening(false)}
                title="Cancel"
                style={{ display: 'flex', alignItems: 'center', gap: 5, padding: '7px 14px', borderRadius: 10, border: '1.5px solid #E5E7EB', background: '#fff', color: '#6B7280', fontSize: 13, fontWeight: 600, cursor: 'pointer' }}
              >
                <X size={14} /> Cancel
              </button>
              <button
                onClick={() => stopListening(true)}
                disabled={!fullTranscript}
                title="Send"
                style={{ display: 'flex', alignItems: 'center', gap: 5, padding: '7px 16px', borderRadius: 10, border: 'none', background: fullTranscript ? '#6366F1' : '#E5E7EB', color: fullTranscript ? '#fff' : '#9CA3AF', fontSize: 13, fontWeight: 700, cursor: fullTranscript ? 'pointer' : 'not-allowed' }}
              >
                <Send size={14} /> Send
              </button>
            </div>
          </div>
        ) : (
          /* ── Normal text input ── */
          <div style={{ display: 'flex', gap: 8, alignItems: 'flex-end' }}>
            <button
              onClick={startListening}
              title="Gravar voz"
              style={{ width: 42, height: 42, borderRadius: 12, border: 'none', flexShrink: 0, background: '#F3F4F6', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', position: 'relative' }}
            >
              <Mic size={16} color="#6B7280" />
            </button>
            <textarea
              ref={inputRef}
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={onKey}
              placeholder="Type or use the mic (Enter to send)"
              rows={2}
              style={{ flex: 1, resize: 'none', padding: '10px 14px', borderRadius: 12, border: '1.5px solid #E5E7EB', fontSize: 14, fontFamily: 'inherit', color: '#111827', background: '#fff', outline: 'none', lineHeight: 1.5 }}
            />
            <button
              onClick={() => send()}
              disabled={!input.trim() || sending}
              style={{ width: 42, height: 42, borderRadius: 12, border: 'none', flexShrink: 0, background: input.trim() && !sending ? '#111827' : '#E5E7EB', cursor: input.trim() && !sending ? 'pointer' : 'not-allowed', display: 'flex', alignItems: 'center', justifyContent: 'center', transition: 'background .15s' }}
            >
              <Send size={16} color={input.trim() && !sending ? '#fff' : '#9CA3AF'} />
            </button>
          </div>
        )}
      </div>

      <style>{`@keyframes spin { to { transform: rotate(360deg) } }`}</style>
    </div>
  )
}

/* ── Main page ───────────────────────────────────────────────────────── */
export function EnglishLearning() {
  const navigate = useNavigate()
  const [cards, setCards]         = useState([])
  const [loading, setLoading]     = useState(true)
  const [showImport, setShowImport] = useState(false)
  const [activeTab, setActiveTab] = useState('chat')
  const [autoImporting, setAutoImporting] = useState(false)
  const autoImportDone = useRef(false)

  // Auto-import quando vem do bookmarklet (?chatgpt_import=<base64>)
  useEffect(() => {
    if (autoImportDone.current) return
    const params = new URLSearchParams(window.location.search)
    const encoded = params.get('chatgpt_import')
    if (!encoded) return

    autoImportDone.current = true
    // Limpa o param da URL sem recarregar
    window.history.replaceState({}, '', window.location.pathname)

    const text = decodeURIComponent(escape(atob(encoded)))
    if (!text || text.length < 20) return

    setAutoImporting(true)
    apiService.request('/english/sessions', {
      method: 'POST',
      body: JSON.stringify({ raw_text: text }),
    }).then(res => {
      if (res?.cards?.length) setCards(prev => [...res.cards, ...prev])
    }).finally(() => setAutoImporting(false))
  }, [])

  const loadCards = useCallback(async () => {
    try {
      const data = await apiService.request('/english/cards')
      setCards(data)
    } catch {
      // silently ignore
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { loadCards() }, [loadCards])

  // Atualiza automaticamente quando outra aba salva novos cards
  useEffect(() => {
    let bc
    try {
      bc = new BroadcastChannel('orbi_english_cards')
      bc.onmessage = () => loadCards()
    } catch {}
    return () => { try { bc?.close() } catch {} }
  }, [loadCards])

  const handleImported = (newCards) => {
    setCards(prev => [...newCards, ...prev])
    setShowImport(false)
  }

  const handleDelete = async (id) => {
    try {
      await apiService.request(`/english/cards/${id}`, { method: 'DELETE' })
      setCards(prev => prev.filter(c => c.id !== id))
    } catch { /* ignore */ }
  }

  const handleReview = async (id, status) => {
    try {
      const updated = await apiService.request(`/english/cards/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      })
      setCards(prev => prev.map(c => c.id === id ? { ...c, ...updated } : c))
    } catch { /* ignore */ }
  }

  const visibleCards = activeTab === 'all' || activeTab === 'review'
    ? cards
    : cards.filter(c => c.card_type === activeTab)

  const reviewCards = cards.filter(c => c.status === 'learning')
  const isReview = activeTab === 'review'

  return (
    <div style={{ padding: '28px 24px', maxWidth: 900, margin: '0 auto' }}>
      {/* header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{
            width: 38, height: 38, borderRadius: 11, background: '#111827',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            <BookMarked size={18} color="#fff" />
          </div>
          <div>
            <h1 style={{ margin: 0, fontSize: 20, fontWeight: 800, color: '#111827' }}>English Cards</h1>
            <p style={{ margin: 0, fontSize: 12, color: '#9CA3AF' }}>Your personal learning memory</p>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <button
            onClick={() => navigate('/learn')}
            title="Base de conhecimento"
            style={{
              display: 'flex', alignItems: 'center', gap: 5,
              padding: '7px 12px', borderRadius: 10, border: '1.5px solid #C7D2FE',
              background: '#EEF2FF', color: '#4C60AA', fontWeight: 600, fontSize: 12.5, cursor: 'pointer',
            }}
          >
            <Network size={13} />
            Knowledge
          </button>
          <button
            onClick={() => setShowImport(s => !s)}
            style={{
              display: 'flex', alignItems: 'center', gap: 6,
              padding: '8px 16px', borderRadius: 10, border: 'none',
              background: '#111827', color: '#fff', fontWeight: 700, fontSize: 13, cursor: 'pointer',
            }}
          >
            {showImport ? <ChevronUp size={14} /> : <Plus size={14} />}
            {showImport ? 'Close' : 'Import conversation'}
          </button>
        </div>
      </div>

      {/* import form */}
      {showImport && <ImportForm onImported={handleImported} />}

      {/* stats */}
      {activeTab !== 'chat' && !loading && cards.length > 0 && <Stats cards={cards} />}

      {/* tabs */}
      <div style={{
        display: 'flex', gap: 2, marginBottom: 20,
        borderBottom: '1.5px solid #F3F4F6',
        overflowX: 'auto', overflowY: 'visible',
        scrollbarWidth: 'none', WebkitOverflowScrolling: 'touch',
        paddingBottom: 0,
      }}>
        <style>{`.eng-tabs::-webkit-scrollbar{display:none}`}</style>
        {TABS.map(tab => {
          const isChat   = tab.key === 'chat'
          const isActive = activeTab === tab.key
          const count = tab.key === 'all' ? cards.length
            : tab.key === 'review' ? reviewCards.length
            : tab.key === 'chat' ? 0
            : cards.filter(c => c.card_type === tab.key).length
          return (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              style={{
                flexShrink: 0,
                padding: '7px 12px',
                border: 'none',
                background: isChat && !isActive ? '#F0F3FF' : 'none',
                borderRadius: isChat ? '8px 8px 0 0' : 0,
                cursor: 'pointer',
                fontSize: 13, whiteSpace: 'nowrap',
                fontWeight: isActive ? 700 : isChat ? 600 : 500,
                color: isActive ? (isChat ? '#4C60AA' : '#111827') : isChat ? '#4C60AA' : '#9CA3AF',
                borderBottom: isActive ? `2.5px solid ${isChat ? '#4C60AA' : '#111827'}` : '2.5px solid transparent',
                marginBottom: -1.5, display: 'flex', alignItems: 'center', gap: 4,
              }}
            >
              {isChat && <MessageSquare size={11} />}
              {tab.label}
              {count > 0 && (
                <span style={{
                  fontSize: 10, fontWeight: 700,
                  background: isActive ? '#111827' : '#F3F4F6',
                  color: isActive ? '#fff' : '#6B7280',
                  borderRadius: 20, padding: '1px 5px',
                }}>
                  {count}
                </span>
              )}
            </button>
          )
        })}
      </div>

      {/* chat tab */}
      {activeTab === 'chat' && <EnglishChat onCorrectionsAdded={loadCards} />}

      {/* review mode hint */}
      {isReview && reviewCards.length > 0 && (
        <div style={{
          background: '#FFFBEB', border: '1px solid #FDE68A', borderRadius: 10,
          padding: '10px 14px', marginBottom: 16, fontSize: 12.5, color: '#92400E',
        }}>
          Flip a card, then mark if you knew it or still need to practice.
        </div>
      )}

      {/* loading */}
      {activeTab !== 'chat' && loading && (
        <div style={{ textAlign: 'center', padding: '60px 0', color: '#9CA3AF' }}>
          <Loader2 size={28} style={{ animation: 'spin 1s linear infinite', marginBottom: 8 }} />
          <p style={{ margin: 0, fontSize: 13 }}>Loading cards...</p>
        </div>
      )}

      {/* empty state */}
      {activeTab !== 'chat' && !loading && cards.length === 0 && (
        <div style={{ textAlign: 'center', padding: '60px 0', color: '#9CA3AF' }}>
          <BookOpen size={40} style={{ marginBottom: 12, opacity: 0.4 }} />
          <p style={{ margin: '0 0 6px', fontSize: 15, fontWeight: 600, color: '#6B7280' }}>No cards yet</p>
          <p style={{ margin: 0, fontSize: 13 }}>Import a ChatGPT conversation to extract your first vocabulary cards.</p>
        </div>
      )}

      {/* review empty */}
      {activeTab !== 'chat' && !loading && isReview && reviewCards.length === 0 && (
        <div style={{ textAlign: 'center', padding: '60px 0', color: '#9CA3AF' }}>
          <Check size={40} style={{ marginBottom: 12, color: '#10B981', opacity: 0.7 }} />
          <p style={{ margin: '0 0 6px', fontSize: 15, fontWeight: 600, color: '#6B7280' }}>All caught up!</p>
          <p style={{ margin: 0, fontSize: 13 }}>No cards left to review right now.</p>
        </div>
      )}

      {/* cards grid */}
      {activeTab !== 'chat' && !loading && (
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))',
          gap: 14,
        }}>
          {(isReview ? reviewCards : visibleCards).map(card => (
            <FlashCard
              key={card.id}
              card={card}
              onDelete={handleDelete}
              reviewMode={isReview}
              onReview={handleReview}
            />
          ))}
        </div>
      )}

      <style>{`@keyframes spin { to { transform: rotate(360deg) } }`}</style>
    </div>
  )
}
