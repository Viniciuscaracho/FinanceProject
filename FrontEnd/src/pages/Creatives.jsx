import { useCallback, useEffect, useState } from 'react'
import { ImagePlus, Loader2, Pencil, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Switch } from '@/components/ui/switch'
import { apiService } from '@/lib/api'

/* Criativos: imagens que a IA anexa às mensagens automáticas quando combinam
 * com o que a cliente disse. */

const EMPTY = { id: null, title: '', description: '', active: true, file: null, preview: null, imageUrl: null }

export function Creatives() {
  const [creatives, setCreatives] = useState(null)
  const [form, setForm] = useState(EMPTY)
  const [saving, setSaving] = useState(false)

  const load = useCallback(() => apiService.getCreatives().then(setCreatives).catch((e) => { setCreatives([]); toast.error(e.message) }), [])

  useEffect(() => { load() }, [load])
  useEffect(() => () => { if (form.preview) URL.revokeObjectURL(form.preview) }, [form.preview])

  const set = (field) => (e) => setForm({ ...form, [field]: e.target.value })
  const image = form.preview || form.imageUrl

  const edit = (c) => {
    setForm({ ...EMPTY, id: c.id, title: c.title, description: c.description, active: c.active, imageUrl: c.image_url })
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const pickImage = (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (file) setForm({ ...form, file, preview: URL.createObjectURL(file) })
  }

  const save = async (e) => {
    e.preventDefault()
    if (!image) return toast.error('Envie a imagem do criativo')

    const data = new FormData()
    data.append('title', form.title)
    data.append('description', form.description)
    data.append('active', form.active)
    if (form.file) data.append('image', form.file)

    setSaving(true)
    try {
      await apiService.saveCreative(form.id, data)
      toast.success('Criativo salvo')
      setForm(EMPTY)
      await load()
    } catch (err) {
      toast.error(err.message)
    } finally {
      setSaving(false)
    }
  }

  const remove = async (c) => {
    if (!window.confirm(`Apagar o criativo "${c.title}"?`)) return
    try {
      await apiService.deleteCreative(c.id)
      if (form.id === c.id) setForm(EMPTY)
      await load()
    } catch (err) {
      toast.error(err.message)
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div>
        <h1 className="text-2xl font-bold">Criativos</h1>
        <p className="text-muted-foreground">
          Suas imagens de divulgação. Nas mensagens automáticas, a IA escolhe a que combina com o que a cliente disse,
          ou não envia nenhuma. A mesma imagem não se repete para a cliente em menos de 24 horas.
        </p>
      </div>

      <Card>
        <CardHeader><CardTitle>{form.id ? 'Editar criativo' : 'Novo criativo'}</CardTitle></CardHeader>
        <CardContent>
          <form onSubmit={save} className="space-y-3">
            <div className="flex flex-wrap items-center gap-3">
              {image && <img src={image} alt="Imagem do criativo" className="h-24 w-24 rounded-lg border object-cover" />}
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border px-3 py-2 text-sm font-medium">
                <ImagePlus size={14} /> {image ? 'Trocar imagem' : 'Escolher imagem'}
                <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={pickImage} />
              </label>
              <span className="text-xs text-muted-foreground">JPG, PNG ou WebP, de até 5 MB</span>
            </div>
            <div>
              <Label htmlFor="title">Nome</Label>
              <Input id="title" required maxLength={60} value={form.title} onChange={set('title')} placeholder="Ex.: Promoção de fim de ano" />
            </div>
            <div>
              <Label htmlFor="description">Quando a IA deve usar esta imagem</Label>
              <Textarea id="description" required rows={3} maxLength={300} value={form.description} onChange={set('description')}
                placeholder="Ex.: quando a cliente perguntar sobre preço ou promoção" />
            </div>
            <div className="flex items-center justify-between">
              <Label htmlFor="active">Ativo</Label>
              <Switch id="active" checked={form.active} onCheckedChange={(active) => setForm({ ...form, active })} />
            </div>
            <div className="flex gap-2">
              <Button type="submit" disabled={saving}>{saving ? 'Salvando…' : 'Salvar'}</Button>
              {(form.id || form.title || image) && <Button type="button" variant="ghost" onClick={() => setForm(EMPTY)}>Limpar</Button>}
            </div>
          </form>
        </CardContent>
      </Card>

      {creatives === null && <div className="flex justify-center p-6"><Loader2 className="animate-spin" /></div>}
      {creatives?.length === 0 && <p className="text-sm text-muted-foreground">Nenhum criativo cadastrado ainda.</p>}
      {creatives?.map((c) => (
        <Card key={c.id}>
          <CardContent className="flex gap-3 pt-6">
            {c.image_url && <img src={c.image_url} alt={c.title} className="h-20 w-20 shrink-0 rounded-lg border object-cover" />}
            <div className="min-w-0 flex-1">
              <strong>{c.title}</strong>
              <p className="text-sm">{c.description}</p>
              {!c.active && <p className="text-xs text-muted-foreground">Pausado: a IA não envia</p>}
            </div>
            <Button variant="ghost" size="icon" aria-label={`Editar ${c.title}`} onClick={() => edit(c)}><Pencil size={14} /></Button>
            <Button variant="ghost" size="icon" aria-label={`Apagar ${c.title}`} onClick={() => remove(c)}><Trash2 size={14} /></Button>
          </CardContent>
        </Card>
      ))}
    </div>
  )
}
