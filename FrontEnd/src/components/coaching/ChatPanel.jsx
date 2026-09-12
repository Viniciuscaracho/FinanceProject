import { useState, useRef, useEffect } from 'react'
import { Send, Mic, MicOff, Loader2, Bot, User } from 'lucide-react'
import { apiService } from '@/lib/api'
import { T } from '@/lib/tokens'
import { toast } from 'sonner'

const BRAND = '#4C60AA'

function ChatMessage({ msg }) {
  const isUser = msg.role === 'user'
  return (
    <div style={{
      display: 'flex',
      justifyContent: isUser ? 'flex-end' : 'flex-start',
      gap: 8,
      alignItems: 'flex-end',
    }}>
      {!isUser && (
        <div style={{
          width: 28, height: 28, borderRadius: '50%', flexShrink: 0,
          background: BRAND, display: 'flex', alignItems: 'center', justifyContent: 'center',
        }}>
          <Bot size={14} color="#fff" />
        </div>
      )}
      <div style={{
        maxWidth: '75%',
        padding: '10px 14px',
        borderRadius: isUser ? '16px 16px 4px 16px' : '16px 16px 16px 4px',
        background: isUser ? BRAND : T.chip,
        color: isUser ? '#fff' : T.text,
        fontSize: 13.5,
        lineHeight: 1.6,
        whiteSpace: 'pre-wrap',
        wordBreak: 'break-word',
      }}>
        {msg.content}
      </div>
      {isUser && (
        <div style={{
          width: 28, height: 28, borderRadius: '50%', flexShrink: 0,
          background: T.chip, display: 'flex', alignItems: 'center', justifyContent: 'center',
        }}>
          <User size={14} color={T.muted} />
        </div>
      )}
    </div>
  )
}

function TypingIndicator() {
  return (
    <div style={{ display: 'flex', alignItems: 'flex-end', gap: 8 }}>
      <div style={{
        width: 28, height: 28, borderRadius: '50%', flexShrink: 0,
        background: BRAND, display: 'flex', alignItems: 'center', justifyContent: 'center',
      }}>
        <Bot size={14} color="#fff" />
      </div>
      <div style={{
        padding: '10px 16px', borderRadius: '16px 16px 16px 4px',
        background: T.chip, display: 'flex', gap: 4, alignItems: 'center',
      }}>
        {[0, 1, 2].map(i => (
          <div key={i} style={{
            width: 6, height: 6, borderRadius: '50%', background: T.muted,
            animation: `bounce 1.2s ease-in-out ${i * 0.2}s infinite`,
          }} />
        ))}
      </div>
    </div>
  )
}

export function ChatPanel({ contactId }) {
  const [messages,    setMessages]    = useState([])
  const [input,       setInput]       = useState('')
  const [loading,     setLoading]     = useState(false)
  const [isRecording, setIsRecording] = useState(false)
  const [isTranscribing, setIsTranscribing] = useState(false)

  const bottomRef        = useRef(null)
  const inputRef         = useRef(null)
  const mediaRecorderRef = useRef(null)
  const audioChunksRef   = useRef([])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, loading])

  const send = async (text) => {
    const content = (text ?? input).trim()
    if (!content || loading) return

    const userMsg = { role: 'user', content }
    const nextMessages = [...messages, userMsg]
    setMessages(nextMessages)
    setInput('')
    setLoading(true)

    try {
      const history = messages.map(m => ({ role: m.role, content: m.content }))
      const res = await apiService.chatWithContact(contactId, content, history)
      setMessages(prev => [...prev, { role: 'assistant', content: res.response }])
    } catch {
      toast.error('Erro ao enviar mensagem')
      setMessages(prev => prev.slice(0, -1))
    } finally {
      setLoading(false)
      setTimeout(() => inputRef.current?.focus(), 50)
    }
  }

  const toggleRecording = async () => {
    if (isRecording) {
      mediaRecorderRef.current?.stop()
      return
    }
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
        if (blob.size === 0) return
        setIsTranscribing(true)
        try {
          const res = await apiService.transcribeAudioForChat(contactId, blob)
          await send(res.text)
        } catch {
          toast.error('Erro ao transcrever áudio')
        } finally {
          setIsTranscribing(false)
        }
      }

      mediaRecorderRef.current = recorder
      recorder.start()
      setIsRecording(true)
    } catch {
      toast.error('Acesso ao microfone negado')
    }
  }

  const busy = loading || isTranscribing

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', minHeight: 400 }}>
      <style>{`
        @keyframes bounce {
          0%, 80%, 100% { transform: translateY(0); opacity: 0.4; }
          40% { transform: translateY(-6px); opacity: 1; }
        }
      `}</style>

      {/* Messages area */}
      <div style={{
        flex: 1, overflowY: 'auto', padding: '16px 0',
        display: 'flex', flexDirection: 'column', gap: 12,
      }}>
        {messages.length === 0 && (
          <div style={{
            textAlign: 'center', padding: '32px 16px',
            color: T.muted, fontSize: 13,
          }}>
            <Bot size={32} color={T.muted} style={{ margin: '0 auto 12px', display: 'block' }} />
            <p style={{ margin: 0, fontWeight: 600 }}>Pergunte sobre seu histórico</p>
            <p style={{ margin: '6px 0 0', fontSize: 12 }}>
              Como está meu sono esta semana? Qual a tendência de carga?
            </p>
          </div>
        )}
        {messages.map((msg, i) => <ChatMessage key={i} msg={msg} />)}
        {busy && <TypingIndicator />}
        <div ref={bottomRef} />
      </div>

      {/* Input area */}
      <div style={{
        borderTop: `1px solid ${T.border}`,
        paddingTop: 12,
        display: 'flex', gap: 8, alignItems: 'flex-end',
      }}>
        {/* Mic button */}
        <button
          onClick={toggleRecording}
          disabled={loading}
          title={isRecording ? 'Parar gravação' : 'Gravar por voz'}
          style={{
            width: 38, height: 38, borderRadius: 10, flexShrink: 0,
            border: 'none', cursor: loading ? 'default' : 'pointer',
            background: isRecording ? '#EF4444' : T.chip,
            color: isRecording ? '#fff' : T.brand,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            opacity: loading ? 0.5 : 1,
            transition: 'background 150ms',
          }}
        >
          {isTranscribing
            ? <Loader2 size={16} style={{ animation: 'spin 1s linear infinite' }} />
            : isRecording
              ? <MicOff size={16} />
              : <Mic size={16} />}
        </button>

        {/* Text input */}
        <textarea
          ref={inputRef}
          value={input}
          onChange={e => setInput(e.target.value)}
          onKeyDown={e => {
            if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send() }
          }}
          placeholder={isRecording ? 'Gravando…' : 'Pergunte algo sobre seu histórico…'}
          disabled={busy || isRecording}
          rows={1}
          style={{
            flex: 1, resize: 'none', border: `1px solid ${T.border}`,
            borderRadius: 10, padding: '9px 12px',
            fontSize: 13.5, fontFamily: 'inherit', outline: 'none',
            background: T.bg ?? '#fff', color: T.text,
            maxHeight: 120, overflowY: 'auto',
            transition: 'border-color 150ms',
            opacity: (busy || isRecording) ? 0.7 : 1,
          }}
          onFocus={e => { e.target.style.borderColor = BRAND }}
          onBlur={e => { e.target.style.borderColor = T.border }}
        />

        {/* Send button */}
        <button
          onClick={() => send()}
          disabled={busy || !input.trim()}
          style={{
            width: 38, height: 38, borderRadius: 10, flexShrink: 0,
            border: 'none', cursor: (busy || !input.trim()) ? 'default' : 'pointer',
            background: (busy || !input.trim()) ? T.chip : BRAND,
            color: (busy || !input.trim()) ? T.muted : '#fff',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            transition: 'background 150ms, color 150ms',
          }}
        >
          {loading
            ? <Loader2 size={16} style={{ animation: 'spin 1s linear infinite' }} />
            : <Send size={16} />}
        </button>
      </div>
    </div>
  )
}
