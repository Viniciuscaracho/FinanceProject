import { useCallback, useEffect, useState } from 'react'
import { ImagePlus, Loader2, Pause, Pencil, Play, Trash2, X } from 'lucide-react'
import { toast } from 'sonner'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { apiService } from '@/lib/api'

/* Mensagens programadas: texto que sai sozinho na data marcada. */

const FREQUENCIES = { once: 'Uma vez', daily: 'Todo dia', weekly: 'Toda semana', monthly: 'Todo mês' }
const EMPTY = { id: null, title: '', body: '', frequency: 'once', when: '', conversationIds: [], file: null, preview: null, imageUrl: null, removeImage: false }

// <input type="datetime-local"> trabalha no horário do aparelho, sem fuso.
const toInput = (iso) => {
  const date = new Date(iso)
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16)
}
const format = (iso) => new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })

export function ScheduledMessages() {
  const [messages, setMessages] = useState(null)
  const [conversations, setConversations] = useState([])
  const [form, setForm] = useState(EMPTY)
  const [saving, setSaving] = useState(false)

  const load = useCallback(() => apiService.getScheduledMessages().then(setMessages).catch((e) => { setMessages([]); toast.error(e.message) }), [])

  useEffect(() => {
    load()
    apiService.getWhatsappConversations().then(setConversations).catch((e) => toast.error(e.message))
  }, [load])

  const set = (field) => (e) => setForm({ ...form, [field]: e.target.value })
  const selected = new Set(form.conversationIds)
  const image = form.preview || (!form.removeImage && form.imageUrl)
  useEffect(() => () => { if (form.preview) URL.revokeObjectURL(form.preview) }, [form.preview])

  const pickImage = (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (file) setForm({ ...form, file, preview: URL.createObjectURL(file), removeImage: false })
  }
  const allSelected = conversations.length > 0 && selected.size === conversations.length

  const toggle = (id) => setForm({
    ...form,
    conversationIds: selected.has(id) ? form.conversationIds.filter((x) => x !== id) : [...form.conversationIds, id],
  })

  const run = async (action, success) => {
    try {
      await action()
      if (success) toast.success(success)
      await load()
      return true
    } catch (err) {
      toast.error(err.message)
      return false
    }
  }

  const save = async (e) => {
    e.preventDefault()
    const data = new FormData()
    data.append('title', form.title)
    data.append('body', form.body)
    data.append('frequency', form.frequency)
    data.append('next_run_at', new Date(form.when).toISOString())
    data.append('active', 'true')
    form.conversationIds.forEach((id) => data.append('conversation_ids[]', id))
    if (form.file) data.append('image', form.file)
    if (form.removeImage) data.append('remove_image', 'true')

    setSaving(true)
    const saved = await run(() => apiService.saveScheduledMessage(form.id, data), 'Mensagem programada')
    if (saved) setForm(EMPTY)
    setSaving(false)
  }

  const edit = (m) => {
    setForm({ ...EMPTY, imageUrl: m.image_url, id: m.id, title: m.title, body: m.body, frequency: m.frequency, when: toInput(m.next_run_at), conversationIds: m.conversation_ids })
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const remove = async (m) => {
    if (!window.confirm(`Apagar a mensagem "${m.title}"?`)) return
    if (await run(() => apiService.deleteScheduledMessage(m.id)) && form.id === m.id) setForm(EMPTY)
  }

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div>
        <h1 className="text-2xl font-bold">Mensagens programadas</h1>
        <p className="text-muted-foreground">
          Sai sozinha na data marcada, dentro do horário de envio. Pelo número oficial, o WhatsApp só entrega texto
          a quem escreveu nas últimas 24 horas.
        </p>
      </div>

      <Card>
        <CardHeader><CardTitle>{form.id ? 'Editar mensagem' : 'Nova mensagem'}</CardTitle></CardHeader>
        <CardContent>
          <form onSubmit={save} className="space-y-3">
            <div>
              <Label htmlFor="title">Nome (só você vê)</Label>
              <Input id="title" required maxLength={60} value={form.title} onChange={set('title')} />
            </div>
            <div>
              <Label htmlFor="body">Mensagem</Label>
              <Textarea id="body" required={!image} maxLength={1000} rows={4} value={form.body} onChange={set('body')} />
            </div>
            <div>
              <Label htmlFor="image" className="flex cursor-pointer items-center gap-2">
                <ImagePlus className="h-4 w-4" />
                {image ? 'Trocar imagem' : 'Adicionar imagem (JPG, PNG ou WebP, até 5 MB)'}
              </Label>
              <input id="image" type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={pickImage} />
              {image && (
                <div className="relative mt-2 inline-block">
                  <img src={image} alt="Imagem da mensagem" className="max-h-40 rounded-md border" />
                  <Button type="button" variant="secondary" size="icon" aria-label="Remover imagem" className="absolute right-1 top-1 h-7 w-7"
                    onClick={() => setForm({ ...form, file: null, preview: null, removeImage: true })}>
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              )}
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <Label htmlFor="when">Data e hora do envio</Label>
                <Input id="when" type="datetime-local" required value={form.when} onChange={set('when')} />
              </div>
              <div>
                <Label htmlFor="frequency">Repetir</Label>
                <select id="frequency" value={form.frequency} onChange={set('frequency')}
                  className="h-10 w-full rounded-md border bg-background px-3 text-sm">
                  {Object.entries(FREQUENCIES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
              </div>
            </div>
            <fieldset>
              <legend className="text-sm font-medium">Clientes ({selected.size})</legend>
              {conversations.length === 0 ? (
                <p className="text-sm text-muted-foreground">Nenhuma conversa ainda. As clientes aparecem aqui depois de escreverem para você.</p>
              ) : (
                <div className="mt-1 max-h-56 space-y-1 overflow-y-auto rounded-md border p-2">
                  <label className="flex items-center gap-2 text-sm font-medium">
                    <input type="checkbox" checked={allSelected}
                      onChange={() => setForm({ ...form, conversationIds: allSelected ? [] : conversations.map((c) => c.id) })} />
                    Todas
                  </label>
                  {conversations.map((c) => (
                    <label key={c.id} className="flex items-center gap-2 text-sm">
                      <input type="checkbox" checked={selected.has(c.id)} onChange={() => toggle(c.id)} />
                      <span>{c.name}</span>
                      <span className="text-muted-foreground">{c.phone}</span>
                    </label>
                  ))}
                </div>
              )}
            </fieldset>
            <div className="flex gap-2">
              <Button type="submit" disabled={saving || selected.size === 0}>
                {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {form.id ? 'Salvar' : 'Programar'}
              </Button>
              {form.id && <Button type="button" variant="ghost" onClick={() => setForm(EMPTY)}>Cancelar</Button>}
            </div>
          </form>
        </CardContent>
      </Card>

      {messages === null && <Loader2 className="mx-auto h-5 w-5 animate-spin" />}
      {messages?.map((m) => (
        <Card key={m.id}>
          <CardContent className="flex items-start justify-between gap-3 pt-6">
            <div className="min-w-0">
              <p className="font-medium">{m.title}</p>
              {m.image_url && <img src={m.image_url} alt="" className="my-1 max-h-24 rounded-md border" />}
              <p className="whitespace-pre-wrap text-sm">{m.body}</p>
              <p className="mt-1 text-sm text-muted-foreground">
                {m.active ? `Próximo envio: ${format(m.next_run_at)}` : m.last_run_at && m.frequency === 'once' ? 'Concluída' : 'Pausada'}
                {' · '}{FREQUENCIES[m.frequency]}{' · '}{m.conversation_ids.length} cliente(s)
              </p>
              {m.last_run_at && (
                <p className="text-sm text-muted-foreground">
                  Último envio {format(m.last_run_at)}: {m.last_sent_count} enviada(s), {m.last_failed_count} falha(s)
                  {m.last_error && ` — ${m.last_error}`}
                </p>
              )}
            </div>
            <div className="flex shrink-0 gap-1">
              {(m.active || m.frequency !== 'once') && (
                <Button variant="ghost" size="icon" aria-label={m.active ? 'Pausar' : 'Retomar'}
                  onClick={() => run(() => apiService.saveScheduledMessage(m.id, { active: !m.active }))}>
                  {m.active ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                </Button>
              )}
              <Button variant="ghost" size="icon" aria-label="Editar" onClick={() => edit(m)}><Pencil className="h-4 w-4" /></Button>
              <Button variant="ghost" size="icon" aria-label="Apagar" onClick={() => remove(m)}><Trash2 className="h-4 w-4" /></Button>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  )
}
