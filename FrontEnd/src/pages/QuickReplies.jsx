import { useCallback, useEffect, useState } from 'react'
import { ImagePlus, Loader2, Pencil, Trash2, X } from 'lucide-react'
import { toast } from 'sonner'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Switch } from '@/components/ui/switch'
import { apiService } from '@/lib/api'

/* Respostas prontas: o que a vendedora já sabe responder, por tipo de dúvida.
 * Elas são sugeridas na conversa e, se ela quiser, aparecem na loja. */

const SUGGESTIONS = [
  { title: 'Preço', keywords: 'preço, valor, quanto custa, quanto é, quanto ta' },
  { title: 'Entrega e frete', keywords: 'entrega, frete, envio, envia, chega, prazo' },
  { title: 'Formas de pagamento', keywords: 'pagamento, pagar, pix, cartão, parcela' },
  { title: 'Tamanhos e medidas', keywords: 'tamanho, medida, numeração, serve, veste' },
  { title: 'Troca e devolução', keywords: 'troca, trocar, devolução, garantia' },
  { title: 'Endereço e horário', keywords: 'endereço, onde fica, horário, retirar, retirada' },
]

const EMPTY = { id: null, title: '', keywords: '', body: '', show_in_store: true, file: null, preview: null, imageUrl: null, removeImage: false }

export function QuickReplies() {
  const [replies, setReplies] = useState(null)
  const [form, setForm] = useState(EMPTY)
  const [saving, setSaving] = useState(false)
  const [auto, setAuto] = useState(null)

  useEffect(() => {
    apiService.getWhatsappConfig().then((c) => setAuto(!!c?.auto_quick_reply)).catch(() => {})
  }, [])

  const toggleAuto = async (checked) => {
    try {
      await apiService.updateWhatsappConfig({ auto_quick_reply: checked })
      setAuto(checked)
      toast.success(checked ? 'Envio automático ligado' : 'Envio automático desligado')
    } catch (err) {
      toast.error(err.message)
    }
  }

  const load = useCallback(() => apiService.getQuickReplies().then(setReplies).catch((e) => { setReplies([]); toast.error(e.message) }), [])

  useEffect(() => { load() }, [load])
  useEffect(() => () => { if (form.preview) URL.revokeObjectURL(form.preview) }, [form.preview])

  const set = (field) => (e) => setForm({ ...form, [field]: e.target.value })
  const used = new Set((replies || []).map((r) => r.title.toLowerCase()))
  const image = form.preview || (!form.removeImage && form.imageUrl)

  const edit = (r) => {
    setForm({ ...EMPTY, id: r.id, title: r.title, keywords: r.keywords.join(', '), body: r.body || '', show_in_store: r.show_in_store, imageUrl: r.image_url })
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const pickImage = (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (file) setForm({ ...form, file, preview: URL.createObjectURL(file), removeImage: false })
  }

  const save = async (e) => {
    e.preventDefault()
    const data = new FormData()
    data.append('title', form.title)
    data.append('body', form.body)
    data.append('show_in_store', form.show_in_store)
    const words = form.keywords.split(',').map((w) => w.trim()).filter(Boolean)
    // Campo vazio também precisa ser enviado, senão as palavras antigas ficam.
    for (const word of words.length ? words : ['']) data.append('keywords[]', word)
    if (form.file) data.append('image', form.file)
    if (form.removeImage) data.append('remove_image', 'true')

    setSaving(true)
    try {
      await apiService.saveQuickReply(form.id, data)
      toast.success('Resposta salva')
      setForm(EMPTY)
      await load()
    } catch (err) {
      toast.error(err.message)
    } finally {
      setSaving(false)
    }
  }

  const remove = async (r) => {
    if (!window.confirm(`Apagar a resposta "${r.title}"?`)) return
    try {
      await apiService.deleteQuickReply(r.id)
      if (form.id === r.id) setForm(EMPTY)
      await load()
    } catch (err) {
      toast.error(err.message)
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div>
        <h1 className="text-2xl font-bold">Respostas prontas</h1>
        <p className="text-muted-foreground">Escreva uma vez a resposta de cada tipo de dúvida. Pode ser texto, imagem ou os dois.</p>
      </div>

      {auto !== null && (
        <Card>
          <CardContent className="flex items-center justify-between gap-3 pt-6">
            <div>
              <Label htmlFor="auto">Enviar automaticamente</Label>
              <p className="text-sm text-muted-foreground">
                A IA identifica o assunto pelo título e pelas palavras, e a cliente recebe sua resposta sem alteração.
                No começo da conversa, se nenhuma resposta servir, a IA cumprimenta, pergunta a dúvida e envia o link da sua loja.
                Funciona com o atendente de IA no privado ligado, dentro do horário de envio.
              </p>
            </div>
            <Switch id="auto" checked={auto} onCheckedChange={toggleAuto} />
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader><CardTitle>{form.id ? 'Editar resposta' : 'Nova resposta'}</CardTitle></CardHeader>
        <CardContent>
          {!form.id && (
            <div className="mb-3 flex flex-wrap gap-2">
              {SUGGESTIONS.filter((s) => !used.has(s.title.toLowerCase())).map((s) => (
                <Button key={s.title} type="button" variant="outline" size="sm" onClick={() => setForm({ ...form, ...s })}>{s.title}</Button>
              ))}
            </div>
          )}
          <form onSubmit={save} className="space-y-3">
            <div>
              <Label htmlFor="title">Tipo de dúvida</Label>
              <Input id="title" required maxLength={60} value={form.title} onChange={set('title')} placeholder="Ex.: Entrega e frete" />
            </div>
            <div>
              <Label htmlFor="keywords">Palavras que aparecem na pergunta (separadas por vírgula)</Label>
              <Input id="keywords" value={form.keywords} onChange={set('keywords')} placeholder="entrega, frete, prazo" />
            </div>
            <div>
              <Label htmlFor="body">Resposta</Label>
              <Textarea id="body" rows={4} maxLength={1000} value={form.body} onChange={set('body')} />
            </div>
            <div className="flex flex-wrap items-center gap-3">
              {image && <img src={image} alt="Imagem da resposta" className="h-20 w-20 rounded-lg border object-cover" />}
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border px-3 py-2 text-sm font-medium">
                <ImagePlus size={14} /> {image ? 'Trocar imagem' : 'Adicionar imagem'}
                <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={pickImage} />
              </label>
              {image && (
                <Button type="button" variant="ghost" size="sm" onClick={() => setForm({ ...form, file: null, preview: null, removeImage: true })}>
                  <X size={14} /> Remover
                </Button>
              )}
            </div>
            <div className="flex items-center justify-between">
              <Label htmlFor="show_in_store">Mostrar nas dúvidas frequentes da loja</Label>
              <Switch id="show_in_store" checked={form.show_in_store} onCheckedChange={(show_in_store) => setForm({ ...form, show_in_store })} />
            </div>
            <div className="flex gap-2">
              <Button type="submit" disabled={saving}>{saving ? 'Salvando…' : 'Salvar'}</Button>
              {(form.id || form.title) && <Button type="button" variant="ghost" onClick={() => setForm(EMPTY)}>Limpar</Button>}
            </div>
          </form>
        </CardContent>
      </Card>

      {replies === null && <div className="flex justify-center p-6"><Loader2 className="animate-spin" /></div>}
      {replies?.length === 0 && <p className="text-sm text-muted-foreground">Nenhuma resposta cadastrada ainda.</p>}
      {replies?.map((r) => (
        <Card key={r.id}>
          <CardContent className="flex gap-3 pt-6">
            {r.image_url && <img src={r.image_url} alt={r.title} className="h-16 w-16 shrink-0 rounded-lg border object-cover" />}
            <div className="min-w-0 flex-1">
              <strong>{r.title}</strong>
              {r.body && <p className="whitespace-pre-line text-sm">{r.body}</p>}
              <p className="text-xs text-muted-foreground">
                {r.keywords.length ? `Sugerida quando aparecer: ${r.keywords.join(', ')}` : 'Sem palavras: não é sugerida sozinha'}
                {r.show_in_store ? ' · aparece na loja' : ''}
              </p>
            </div>
            <Button variant="ghost" size="icon" aria-label={`Editar ${r.title}`} onClick={() => edit(r)}><Pencil size={14} /></Button>
            <Button variant="ghost" size="icon" aria-label={`Apagar ${r.title}`} onClick={() => remove(r)}><Trash2 size={14} /></Button>
          </CardContent>
        </Card>
      ))}
    </div>
  )
}
