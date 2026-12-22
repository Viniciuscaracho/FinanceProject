import { useState, useEffect, useMemo } from 'react'
import { Input } from '@/components/ui/input'
import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { apiService } from '@/lib/api'

/* Grupos do número do admin: cada um pode ser liberado pra uma conta de cliente.
 * Sem conta escolhida, a cliente nenhuma vê o grupo. */
export function AdminWhatsappGroupsTab() {
  const [groups, setGroups] = useState([])
  const [accounts, setAccounts] = useState([])
  const [loading, setLoading] = useState(true)
  const [complete, setComplete] = useState(true)
  const [search, setSearch] = useState('')
  const [savingJid, setSavingJid] = useState(null)

  useEffect(() => {
    Promise.all([apiService.getAdminWhatsappGroups(), apiService.getAdminAccounts({ per_page: 200 })])
      .then(([groupData, accountData]) => {
        setGroups(groupData.groups || [])
        setComplete(groupData.complete)
        setAccounts(accountData.accounts || [])
      })
      .catch((err) => toast.error(err.message || 'Erro ao carregar os grupos'))
      .finally(() => setLoading(false))
  }, [])

  const visible = useMemo(() => {
    const term = search.trim().toLowerCase()
    return groups.filter((g) => !term || g.name.toLowerCase().includes(term))
  }, [groups, search])

  const assign = async (group, value) => {
    const accountId = value ? Number(value) : null
    const account = accounts.find((a) => a.id === accountId)
    const question = accountId
      ? `Liberar "${group.name}" para ${account?.name}? A conta passa a ver as mensagens e os participantes do grupo.`
      : `Tirar o acesso de ${group.account_name} ao grupo "${group.name}"?`
    if (!window.confirm(question)) return

    setSavingJid(group.group_jid)
    try {
      await apiService.assignAdminWhatsappGroup(group.group_jid, accountId, group.name)
      setGroups((prev) => prev.map((g) => (g.group_jid === group.group_jid
        ? { ...g, account_id: accountId, account_name: account?.name || null }
        : g)))
      toast.success(accountId ? 'Grupo liberado' : 'Acesso removido')
    } catch (err) {
      toast.error(err.message || 'Erro ao salvar')
    } finally {
      setSavingJid(null)
    }
  }

  if (loading) {
    return (
      <p className="text-sm text-gray-500 flex items-center gap-2">
        <Loader2 className="h-4 w-4 animate-spin" /> Buscando os grupos do número (pode levar um minuto)...
      </p>
    )
  }

  return (
    <div className="space-y-3">
      <p className="text-sm text-gray-500">
        Libere para cada conta apenas os grupos que são dela. Sem conta escolhida, nenhuma cliente vê o grupo.
      </p>
      {!complete && (
        <p className="text-sm text-amber-600">
          O WhatsApp não respondeu: a lista mostra só os grupos já registrados. Recarregue em alguns minutos.
        </p>
      )}
      <Input placeholder="Buscar grupo..." value={search} onChange={(e) => setSearch(e.target.value)} />
      <p className="text-xs text-gray-500">{visible.length} de {groups.length} grupos</p>
      <ul className="divide-y divide-gray-200 dark:divide-gray-700">
        {visible.map((group) => (
          <li key={group.group_jid} className="py-2 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <span className="text-sm truncate">{group.name}</span>
            <select
              aria-label={`Conta com acesso a ${group.name}`}
              className="text-sm border rounded px-2 py-1 sm:w-72 bg-transparent"
              value={group.account_id || ''}
              disabled={savingJid === group.group_jid}
              onChange={(e) => assign(group, e.target.value)}
            >
              <option value="">Nenhuma conta</option>
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>{a.name}{a.email ? ` (${a.email})` : ''}</option>
              ))}
            </select>
          </li>
        ))}
      </ul>
    </div>
  )
}
