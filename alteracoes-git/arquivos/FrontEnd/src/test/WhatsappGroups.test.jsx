import { describe, it, expect, vi, beforeEach } from 'vitest'
import { act, render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { WhatsappGroups } from '../pages/WhatsappGroups'
import { apiService } from '../lib/api'

vi.mock('../lib/api', () => ({
  apiService: {
    getWhatsappGroups: vi.fn(),
    updateWhatsappGroup: vi.fn(),
    syncWhatsappGroupNames: vi.fn(),
    getWhatsappGroupMessages: vi.fn(),
    summarizeWhatsappGroup: vi.fn(),
    getWhatsappGroupSummaries: vi.fn(),
    sendWhatsappGroupReply: vi.fn(),
    getProducts: vi.fn(),
    confirmWhatsappSale: vi.fn(),
  },
}))

function renderPage() {
  return render(
    <MemoryRouter>
      <WhatsappGroups />
    </MemoryRouter>
  )
}

beforeEach(() => {
  Object.defineProperty(navigator, 'clipboard', {
    value: { writeText: vi.fn().mockResolvedValue() },
    configurable: true,
  })
})

describe('WhatsappGroups page', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    apiService.getProducts.mockResolvedValue([])
  })

  it('shows the demo banner and example groups when the account has none yet', async () => {
    apiService.getWhatsappGroups.mockResolvedValue([])

    renderPage()

    expect(await screen.findByText(/você está vendo um exemplo/i)).toBeInTheDocument()
    expect(screen.getByText('Promoção Verão 2026')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /conectar whatsapp/i })).toHaveAttribute('href', '/settings')
  })

  it('renders real groups and hides the demo banner when the account has data', async () => {
    apiService.getWhatsappGroups.mockResolvedValue([
      { id: 1, group_jid: 'a@g.us', name: 'Grupo Real', monitored: true, unread_count: 2, last_message_at: new Date().toISOString() },
    ])

    renderPage()

    expect(await screen.findByText('Grupo Real')).toBeInTheDocument()
    expect(screen.queryByText(/você está vendo um exemplo/i)).not.toBeInTheDocument()
  })

  it('sorts groups with pending messages first', async () => {
    apiService.getWhatsappGroups.mockResolvedValue([
      { id: 1, group_jid: 'a@g.us', name: 'Sem pendência', monitored: true, unread_count: 0, last_message_at: new Date().toISOString() },
      { id: 2, group_jid: 'b@g.us', name: 'Com pendência', monitored: true, unread_count: 5, last_message_at: new Date(Date.now() - 1000).toISOString() },
    ])

    renderPage()
    await screen.findByText('Com pendência')

    const names = screen.getAllByRole('listitem').map((li) => li.textContent)
    expect(names[0]).toContain('Com pendência')
  })

  it('selecting a monitored group loads its messages', async () => {
    apiService.getWhatsappGroups.mockResolvedValue([
      { id: 1, group_jid: 'a@g.us', name: 'Grupo Real', monitored: true, unread_count: 1, last_message_at: new Date().toISOString() },
    ])
    apiService.getWhatsappGroupMessages.mockResolvedValue([
      { id: 10, sender: 'Maria', from_me: false, message_type: 'text', body: 'Tem o vestido azul?', created_at: new Date().toISOString() },
    ])

    renderPage()
    fireEvent.click(await screen.findByText('Grupo Real'))

    expect(await screen.findByText('Tem o vestido azul?')).toBeInTheDocument()
    expect(apiService.getWhatsappGroupMessages).toHaveBeenCalledWith(1)
  })

  it('keeps messages from a previous group out of the selected group', async () => {
    let resolveFirst
    apiService.getWhatsappGroups.mockResolvedValue([
      { id: 1, name: 'Grupo A', monitored: true, unread_count: 0 },
      { id: 2, name: 'Grupo B', monitored: true, unread_count: 0 },
    ])
    apiService.getWhatsappGroupMessages.mockImplementation((id) => id === 1
      ? new Promise((resolve) => { resolveFirst = resolve })
      : Promise.resolve([{ id: 2, sender: 'Ana', body: 'Mensagem do grupo B', created_at: new Date().toISOString() }]))

    renderPage()
    fireEvent.click(await screen.findByText('Grupo A'))
    await waitFor(() => expect(resolveFirst).toBeDefined())
    fireEvent.click(screen.getByText('Grupo B'))
    expect(await screen.findByText('Mensagem do grupo B')).toBeInTheDocument()

    await act(async () => {
      resolveFirst([{ id: 1, sender: 'Maria', body: 'Mensagem do grupo A', created_at: new Date().toISOString() }])
    })
    expect(screen.queryByText('Mensagem do grupo A')).not.toBeInTheDocument()
    expect(screen.getByText('Mensagem do grupo B')).toBeInTheDocument()
  })

  it('does not show a late summary in a different group', async () => {
    let resolveSummary
    apiService.getWhatsappGroups.mockResolvedValue([
      { id: 1, name: 'Grupo A', monitored: true, unread_count: 1 },
      { id: 2, name: 'Grupo B', monitored: true, unread_count: 0 },
    ])
    apiService.getWhatsappGroupMessages.mockResolvedValue([])
    apiService.summarizeWhatsappGroup.mockImplementation(() => new Promise((resolve) => { resolveSummary = resolve }))

    renderPage()
    fireEvent.click(await screen.findByText('Grupo A'))
    fireEvent.click(screen.getByRole('button', { name: /gerar resumo/i }))
    fireEvent.click(screen.getByText('Grupo B'))

    await act(async () => {
      resolveSummary({ summary_text: 'Resumo do grupo A', highlights: [] })
    })
    expect(screen.queryByText('Resumo do grupo A')).not.toBeInTheDocument()
  })

  it('loads messages when monitoring is enabled for the selected group', async () => {
    apiService.getWhatsappGroups.mockResolvedValue([
      { id: 1, name: 'Grupo Real', monitored: false, unread_count: 0 },
    ])
    apiService.updateWhatsappGroup.mockResolvedValue({ id: 1, monitored: true })
    apiService.getWhatsappGroupMessages.mockResolvedValue([])

    renderPage()
    fireEvent.click(await screen.findByText('Grupo Real'))
    fireEvent.click(screen.getByRole('switch'))

    await waitFor(() => expect(apiService.getWhatsappGroupMessages).toHaveBeenCalledWith(1))
  })

  it('shows a potential receipt and confirms the sale with the chosen product and quantity', async () => {
    apiService.getWhatsappGroups.mockResolvedValue([
      { id: 1, group_jid: 'a@g.us', name: 'Grupo Real', monitored: true, unread_count: 1, last_message_at: new Date().toISOString() },
    ])
    apiService.getWhatsappGroupMessages.mockResolvedValue([
      {
        id: 55, sender: 'Maria', from_me: false, message_type: 'image', body: null,
        is_potential_receipt: true, detected_amount_cents: 89000, sale_confirmed: false,
        media_url: 'http://example.com/comprovante.jpg', created_at: new Date().toISOString(),
      },
    ])
    apiService.getProducts.mockResolvedValue([{ id: 3, name: 'Retatrutida' }])
    apiService.confirmWhatsappSale.mockResolvedValue({ success: true })

    renderPage()
    fireEvent.click(await screen.findByText('Grupo Real'))

    expect(await screen.findByText(/parece um comprovante de pagamento/i)).toBeInTheDocument()
    expect(screen.getByText(/890,00/)).toBeInTheDocument()

    fireEvent.change(screen.getByDisplayValue('Produto...'), { target: { value: '3' } })
    fireEvent.click(screen.getByRole('button', { name: /confirmar venda/i }))

    await waitFor(() => {
      expect(apiService.confirmWhatsappSale).toHaveBeenCalledWith(55, '3', 1)
    })
    expect(await screen.findByText(/venda confirmada/i)).toBeInTheDocument()
  })

  it('generating a summary calls the API and renders the result', async () => {
    apiService.getWhatsappGroups.mockResolvedValue([
      { id: 1, group_jid: 'a@g.us', name: 'Grupo Real', monitored: true, unread_count: 1, last_message_at: new Date().toISOString() },
    ])
    apiService.getWhatsappGroupMessages.mockResolvedValue([])
    apiService.summarizeWhatsappGroup.mockResolvedValue({
      summary_text: 'Cliente perguntou sobre o vestido azul.',
      highlights: [{ sender: 'Maria', text: 'Quer o vestido azul', needs_reply: true }],
    })

    renderPage()
    fireEvent.click(await screen.findByText('Grupo Real'))
    await screen.findByText(/nenhuma mensagem lida/i)

    fireEvent.click(screen.getByRole('button', { name: /gerar resumo/i }))

    expect(await screen.findByText('Cliente perguntou sobre o vestido azul.')).toBeInTheDocument()
    expect(screen.getByText(/precisa responder/i)).toBeInTheDocument()
    expect(apiService.summarizeWhatsappGroup).toHaveBeenCalledWith(1)
  })

  it('pre-fills the AI draft reply and sends it to the group on approval', async () => {
    apiService.getWhatsappGroups.mockResolvedValue([
      { id: 1, group_jid: 'a@g.us', name: 'Grupo Real', monitored: true, unread_count: 1, last_message_at: new Date().toISOString() },
    ])
    apiService.getWhatsappGroupMessages.mockResolvedValue([])
    apiService.summarizeWhatsappGroup.mockResolvedValue({
      summary_text: 'Cliente perguntou sobre o vestido azul.',
      highlights: [{
        sender: 'Maria', text: 'Quer o vestido azul', needs_reply: true,
        draft_reply: 'Oi Maria! Temos sim, me chama no privado.',
      }],
    })
    apiService.sendWhatsappGroupReply.mockResolvedValue({ success: true })

    renderPage()
    fireEvent.click(await screen.findByText('Grupo Real'))
    await screen.findByText(/nenhuma mensagem lida/i)
    fireEvent.click(screen.getByRole('button', { name: /gerar resumo/i }))
    await screen.findByText('Cliente perguntou sobre o vestido azul.')

    const textarea = await screen.findByPlaceholderText(/rascunho da resposta/i)
    expect(textarea).toHaveValue('Oi Maria! Temos sim, me chama no privado.')

    fireEvent.click(screen.getByRole('button', { name: /aprovar e enviar/i }))

    await waitFor(() => {
      expect(apiService.sendWhatsappGroupReply).toHaveBeenCalledWith(1, 'Oi Maria! Temos sim, me chama no privado.')
    })
  })

  it('shows mentioned catalog products with a working copy-to-clipboard button', async () => {
    apiService.getWhatsappGroups.mockResolvedValue([
      { id: 1, group_jid: 'a@g.us', name: 'Grupo Real', monitored: true, unread_count: 1, last_message_at: new Date().toISOString() },
    ])
    apiService.getWhatsappGroupMessages.mockResolvedValue([])
    apiService.summarizeWhatsappGroup.mockResolvedValue({
      summary_text: 'Perguntaram sobre a Retatrutida.',
      highlights: [],
      mentioned_products: [
        { id: 9, name: 'Retatrutida', auto_reply_text: 'Temos Retatrutida disponível!', image_url: null },
      ],
    })

    renderPage()
    fireEvent.click(await screen.findByText('Grupo Real'))
    await screen.findByText(/nenhuma mensagem lida/i)
    fireEvent.click(screen.getByRole('button', { name: /gerar resumo/i }))

    expect(await screen.findByText('Retatrutida')).toBeInTheDocument()
    expect(screen.getByText('Temos Retatrutida disponível!')).toBeInTheDocument()

    fireEvent.click(screen.getByTitle('Copiar texto'))

    await waitFor(() => {
      expect(navigator.clipboard.writeText).toHaveBeenCalledWith('Temos Retatrutida disponível!')
    })
  })

  it('shows the example mentioned product in demo mode', async () => {
    apiService.getWhatsappGroups.mockResolvedValue([])

    renderPage()
    fireEvent.click(await screen.findByText('Promoção Verão 2026'))

    expect(await screen.findByText('Produto A')).toBeInTheDocument()
  })

  it('toggling the monitored switch updates the group', async () => {
    apiService.getWhatsappGroups.mockResolvedValue([
      { id: 1, group_jid: 'a@g.us', name: 'Grupo Real', monitored: false, unread_count: 0, last_message_at: null },
    ])
    apiService.updateWhatsappGroup.mockResolvedValue({ id: 1, monitored: true })

    renderPage()
    await screen.findByText('Grupo Real')

    fireEvent.click(screen.getByRole('switch'))

    await waitFor(() => {
      expect(apiService.updateWhatsappGroup).toHaveBeenCalledWith(1, { monitored: true })
    })
  })

  it('shows an unmonitored hint instead of messages for a group that is not monitored', async () => {
    apiService.getWhatsappGroups.mockResolvedValue([
      { id: 1, group_jid: 'a@g.us', name: 'Grupo Pausado', monitored: false, unread_count: 0, last_message_at: null },
    ])

    renderPage()
    fireEvent.click(await screen.findByText('Grupo Pausado'))

    expect(await screen.findByText(/ainda não está sendo monitorado/i)).toBeInTheDocument()
    expect(apiService.getWhatsappGroupMessages).not.toHaveBeenCalled()
  })
})
