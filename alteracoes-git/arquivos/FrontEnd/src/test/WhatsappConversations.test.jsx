import { act, render, screen, fireEvent, waitFor } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import { WhatsappConversations } from '../pages/WhatsappConversations'
import { apiService } from '../lib/api'

vi.mock('../lib/api', () => ({
  apiService: {
    getWhatsappConversations: vi.fn(),
    getWhatsappConversationMessages: vi.fn(),
    generateWhatsappConversationDraft: vi.fn(),
    getWhatsappConversationDrafts: vi.fn(),
    sendWhatsappConversationReply: vi.fn(),
  },
}))

function renderPage() {
  return render(
    <MemoryRouter>
      <WhatsappConversations />
    </MemoryRouter>
  )
}

beforeEach(() => {
  vi.clearAllMocks()
})

describe('WhatsappConversations page', () => {
  it('shows the demo banner and example conversations when the account has none yet', async () => {
    apiService.getWhatsappConversations.mockResolvedValue([])

    renderPage()

    expect(await screen.findByText(/você está vendo um exemplo/i)).toBeInTheDocument()
    expect(screen.getByText('Maria Cliente')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /ir para configurações/i })).toHaveAttribute('href', '/settings')
  })

  it('renders real conversations and hides the demo banner when the account has data', async () => {
    apiService.getWhatsappConversations.mockResolvedValue([
      { id: 1, name: 'Cliente Real', phone: '5511999990000', unread_count: 1, last_message_at: new Date().toISOString() },
    ])

    renderPage()

    expect(await screen.findByText('Cliente Real')).toBeInTheDocument()
    expect(screen.queryByText(/você está vendo um exemplo/i)).not.toBeInTheDocument()
  })

  it('sorts conversations with pending messages first', async () => {
    apiService.getWhatsappConversations.mockResolvedValue([
      { id: 1, name: 'Sem pendência', unread_count: 0, last_message_at: new Date().toISOString() },
      { id: 2, name: 'Com pendência', unread_count: 5, last_message_at: new Date(Date.now() - 1000).toISOString() },
    ])

    renderPage()
    await screen.findByText('Com pendência')

    const names = screen.getAllByRole('listitem').map((li) => li.textContent)
    expect(names[0]).toContain('Com pendência')
  })

  it('selecting a conversation loads its messages', async () => {
    apiService.getWhatsappConversations.mockResolvedValue([
      { id: 1, name: 'Cliente Real', unread_count: 1, last_message_at: new Date().toISOString() },
    ])
    apiService.getWhatsappConversationMessages.mockResolvedValue([
      { id: 10, sender: 'Cliente Real', from_me: false, message_type: 'text', body: 'Tem Retatrutida?', created_at: new Date().toISOString() },
    ])

    renderPage()
    fireEvent.click(await screen.findByText('Cliente Real'))

    expect(await screen.findByText('Tem Retatrutida?')).toBeInTheDocument()
    expect(apiService.getWhatsappConversationMessages).toHaveBeenCalledWith(1)
  })

  it('keeps messages from a previous conversation out of the selected one', async () => {
    let resolveFirst
    apiService.getWhatsappConversations.mockResolvedValue([
      { id: 1, name: 'Cliente A', unread_count: 0 },
      { id: 2, name: 'Cliente B', unread_count: 0 },
    ])
    apiService.getWhatsappConversationMessages.mockImplementation((id) => id === 1
      ? new Promise((resolve) => { resolveFirst = resolve })
      : Promise.resolve([{ id: 2, sender: 'Cliente B', body: 'Mensagem da cliente B', created_at: new Date().toISOString() }]))

    renderPage()
    fireEvent.click(await screen.findByText('Cliente A'))
    await waitFor(() => expect(resolveFirst).toBeDefined())
    fireEvent.click(screen.getByText('Cliente B'))
    expect(await screen.findByText('Mensagem da cliente B')).toBeInTheDocument()

    await act(async () => {
      resolveFirst([{ id: 1, sender: 'Cliente A', body: 'Mensagem da cliente A', created_at: new Date().toISOString() }])
    })
    expect(screen.queryByText('Mensagem da cliente A')).not.toBeInTheDocument()
    expect(screen.getByText('Mensagem da cliente B')).toBeInTheDocument()
  })

  it('generating a draft calls the API and pre-fills the editable textarea', async () => {
    apiService.getWhatsappConversations.mockResolvedValue([
      { id: 1, name: 'Cliente Real', unread_count: 1, last_message_at: new Date().toISOString() },
    ])
    apiService.getWhatsappConversationMessages.mockResolvedValue([])
    apiService.generateWhatsappConversationDraft.mockResolvedValue({
      draft_text: 'Oi! Temos Retatrutida disponível, quer que eu separe uma unidade?',
      messages_count: 1,
    })

    renderPage()
    fireEvent.click(await screen.findByText('Cliente Real'))
    await screen.findByText(/nenhuma mensagem lida/i)

    fireEvent.click(screen.getByRole('button', { name: /gerar resposta/i }))

    const textarea = await screen.findByPlaceholderText(/rascunho da resposta/i)
    expect(textarea).toHaveValue('Oi! Temos Retatrutida disponível, quer que eu separe uma unidade?')
    expect(apiService.generateWhatsappConversationDraft).toHaveBeenCalledWith(1)
  })

  it('does not show a late draft in a different conversation', async () => {
    let resolveDraft
    apiService.getWhatsappConversations.mockResolvedValue([
      { id: 1, name: 'Cliente A', unread_count: 1 },
      { id: 2, name: 'Cliente B', unread_count: 0 },
    ])
    apiService.getWhatsappConversationMessages.mockResolvedValue([])
    apiService.generateWhatsappConversationDraft.mockImplementation(() => new Promise((resolve) => { resolveDraft = resolve }))

    renderPage()
    fireEvent.click(await screen.findByText('Cliente A'))
    fireEvent.click(screen.getByRole('button', { name: /gerar resposta/i }))
    fireEvent.click(screen.getByText('Cliente B'))

    await act(async () => {
      resolveDraft({ draft_text: 'Rascunho da cliente A', messages_count: 1 })
    })
    expect(screen.queryByDisplayValue('Rascunho da cliente A')).not.toBeInTheDocument()
  })

  it('approves and sends the edited draft to the client', async () => {
    apiService.getWhatsappConversations.mockResolvedValue([
      { id: 1, name: 'Cliente Real', unread_count: 1, last_message_at: new Date().toISOString() },
    ])
    apiService.getWhatsappConversationMessages.mockResolvedValue([])
    apiService.generateWhatsappConversationDraft.mockResolvedValue({ draft_text: 'Rascunho original', messages_count: 1 })
    apiService.sendWhatsappConversationReply.mockResolvedValue({ success: true })

    renderPage()
    fireEvent.click(await screen.findByText('Cliente Real'))
    fireEvent.click(screen.getByRole('button', { name: /gerar resposta/i }))
    const textarea = await screen.findByPlaceholderText(/rascunho da resposta/i)

    fireEvent.change(textarea, { target: { value: 'Texto editado pela vendedora' } })
    fireEvent.click(screen.getByRole('button', { name: /aprovar e enviar/i }))

    await waitFor(() => {
      expect(apiService.sendWhatsappConversationReply).toHaveBeenCalledWith(1, 'Texto editado pela vendedora')
    })
  })

  it('shows the example draft and products in demo mode without sending anything', async () => {
    apiService.getWhatsappConversations.mockResolvedValue([])

    renderPage()
    fireEvent.click(await screen.findByText('Maria Cliente'))

    expect(await screen.findByText(/no modo exemplo o envio fica desativado/i)).toBeInTheDocument()
    expect(screen.getByText('Produto A')).toBeInTheDocument()
  })
})
