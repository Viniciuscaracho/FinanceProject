import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { apiService } from '@/lib/api'
import { SellerDashboard } from '@/pages/SellerDashboard'

vi.mock('@/lib/api', () => ({
  apiService: {
    getWhatsappConversations: vi.fn(),
    getWhatsappGroups: vi.fn(),
    getProducts: vi.fn(),
  },
}))

function renderDashboard() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })

  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <SellerDashboard />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('SellerDashboard', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    apiService.getWhatsappConversations.mockResolvedValue([
      { id: 1, unread_count: 2 },
    ])
    apiService.getWhatsappGroups.mockResolvedValue([
      { id: 1, unread_count: 1 },
      { id: 2, unread_count: 0 },
    ])
    apiService.getProducts.mockResolvedValue([
      { id: 1 },
      { id: 2 },
      { id: 3 },
    ])
  })

  it('shows the sales workspace and accurate totals for its key modules', async () => {
    renderDashboard()

    expect(screen.getByRole('heading', { name: 'Sua operação de vendas' })).toBeInTheDocument()
    expect(await screen.findByText(/2 sem ler/)).toBeInTheDocument()
    expect(screen.getByText(/1 sem ler/)).toBeInTheDocument()
    expect(screen.getByText('3', { selector: 'p' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /abrir conversas/i })).toHaveAttribute('href', '/whatsapp-conversations')
  })

  it('surfaces API errors instead of showing an empty success state', async () => {
    apiService.getWhatsappGroups.mockRejectedValue(new Error('Backend indisponível'))

    renderDashboard()

    expect(await screen.findByRole('alert')).toHaveTextContent('Backend indisponível')
    expect(screen.getByRole('button', { name: 'Tentar novamente' })).toBeInTheDocument()
  })
})
