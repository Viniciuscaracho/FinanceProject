import { useState, useEffect, useCallback } from 'react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { apiService } from '@/lib/api'

const EMPTY = { account_id: '', phone_number_id: '', access_token: '' }

/* Números de WhatsApp por conta. O número que recebe a mensagem decide de qual
 * empresa ela é. Grupos aparecem só pra consulta. */
export function AdminWhatsappNumbersTab() {
  const [numbers, setNumbers] = useState([])
  const [accounts, setAccounts] = useState([])
  const [form, setForm] = useState(EMPTY)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  const load = useCallback(
    () => apiService.getAdminWhatsappNumbers()
      .then((data) => setNumbers(data.numbers || []))
      .catch((err) => toast.error(err.message || 'Erro ao carregar os números')),
    []
  )

  useEffect(() => {
    Promise.all([
      load(),
      apiService.getAdminAccounts({ per_page: 200 }).then((data) => setAccounts(data.accounts || [])),
    ]).finally(() => setLoading(false))
  }, [load])

  const run = async (action, message) => {
    setSaving(true)
    try {
      await action()
      await load()
      toast.success(message)
      return true
    } catch (err) {
      toast.error(err.message || 'Erro ao salvar')
      return false
    } finally {
      setSaving(false)
    }
  }

  const submit = async (e) => {
    e.preventDefault()
    const account = accounts.find((a) => a.id === Number(form.account_id))
    if (!window.confirm(`Ligar o número à conta ${account?.name}? O atendente de IA no privado será ativado, e a conta passará a ver só as conversas do número oficial.`)) return
    const ok = await run(
      () => apiService.createAdminWhatsappNumber({ ...form, account_id: account.id }),
      'Número ligado à conta'
    )
    if (ok) setForm(EMPTY)
  }

  const toggle = (n) => {
    if (n.active && !window.confirm(`Desativar ${n.display_phone}? A conta para de receber mensagens nele.`)) return
    run(() => apiService.updateAdminWhatsappNumber(n.id, { active: !n.active }), n.active ? 'Número desativado' : 'Número ativado')
  }

  const remove = (n) => {
    if (!window.confirm(`Remover ${n.display_phone} da conta ${n.account_name}?`)) return
    run(() => apiService.deleteAdminWhatsappNumber(n.id), 'Número removido')
  }

  const field = (name) => ({ value: form[name], onChange: (e) => setForm((f) => ({ ...f, [name]: e.target.value })) })

  if (loading) {
    return <p className="text-sm text-gray-500 flex items-center gap-2"><Loader2 className="h-4 w-4 animate-spin" /> Carregando...</p>
  }

  return (
    <div className="space-y-4">
      <form onSubmit={submit} className="space-y-2 max-w-xl">
        <p className="text-sm text-gray-500">
          Ligar um número oficial (Cloud API) a uma conta. O número precisa estar registrado na Meta, com o webhook apontando pro Orbi.
        </p>
        <select aria-label="Conta" required className="w-full text-sm border rounded px-2 py-2 bg-transparent" {...field('account_id')}>
          <option value="">Escolha a conta</option>
          {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}{a.email ? ` (${a.email})` : ''}</option>)}
        </select>
        <Input aria-label="ID do número" required inputMode="numeric" placeholder="ID do número de telefone (Meta)" {...field('phone_number_id')} />
        <Input aria-label="Token" type="password" autoComplete="off" placeholder="Token da empresa (vazio = token da plataforma)" {...field('access_token')} />
        <Button type="submit" size="sm" disabled={saving}>{saving ? 'Salvando...' : 'Ligar número'}</Button>
      </form>

      <ul className="divide-y divide-gray-200 dark:divide-gray-700">
        {numbers.map((n) => (
          <li key={n.id} className="py-2 flex flex-wrap items-center justify-between gap-2">
            <div className="text-sm">
              <span className="font-medium">{n.display_phone || n.phone_number_id}</span>
              <span className="text-gray-500"> · {n.account_name} · {n.purpose === 'private' ? 'privado' : 'grupos'}</span>
              {n.own_token && <Badge variant="secondary" className="ml-2">token próprio</Badge>}
              {!n.active && <Badge variant="destructive" className="ml-2">desativado</Badge>}
            </div>
            {n.provider === 'cloud' && (
              <div className="flex gap-2">
                <Button variant="outline" size="sm" disabled={saving} onClick={() => toggle(n)}>{n.active ? 'Desativar' : 'Ativar'}</Button>
                <Button variant="ghost" size="sm" disabled={saving} onClick={() => remove(n)}>Remover</Button>
              </div>
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}
