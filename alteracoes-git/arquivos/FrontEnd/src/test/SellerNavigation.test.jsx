import { fireEvent, render, screen } from '@testing-library/react'
import { createElement } from 'react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { Sidebar } from '@/components/layout/Sidebar'
import { BottomNavigation } from '@/components/layout/BottomNavigation'
import { CommandPalette } from '@/components/search/CommandPalette'
import { protectedRoutes } from '@/config/routes'

vi.mock('@/contexts/ThemeContext', () => ({
  useTheme: () => ({ isDarkMode: false }),
}))
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ user: {} }),
}))
vi.mock('@/contexts/CommandPaletteContext', () => ({
  useCommandPalette: () => ({ isOpen: true, close: vi.fn() }),
}))

describe('sales navigation', () => {
  it('shows only current sales sections in the sidebar', () => {
    render(
      <MemoryRouter>
        <Sidebar isCollapsed={false} setIsCollapsed={vi.fn()} isMobile={false} />
      </MemoryRouter>,
    )

    expect(screen.getByRole('link', { name: 'Catálogo' })).toHaveAttribute('href', '/products')
    expect(screen.getByRole('link', { name: 'Transações' })).toHaveAttribute('href', '/transactions')
    expect(screen.queryByText(/legado/i)).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Clientes' })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Relatórios' })).not.toBeInTheDocument()
  })

  it('omits legacy sections and disabled pages from the mobile menu', () => {
    render(<MemoryRouter><BottomNavigation /></MemoryRouter>)
    fireEvent.click(screen.getByRole('button', { name: 'Mais opções' }))

    expect(screen.getByRole('button', { name: 'Catálogo' })).toBeInTheDocument()
    expect(screen.queryByText(/legado/i)).not.toBeInTheDocument()
    expect(screen.queryByText('Clientes')).not.toBeInTheDocument()
    expect(screen.queryByText('Relatórios')).not.toBeInTheDocument()
  })

  it('limits search to sales pages', () => {
    render(<MemoryRouter><CommandPalette /></MemoryRouter>)

    expect(screen.getByText('Catálogo')).toBeInTheDocument()
    expect(screen.queryByText('Atletas')).not.toBeInTheDocument()
    expect(screen.queryByText('Relatórios')).not.toBeInTheDocument()
  })

  it.each(['/contacts', '/contacts/123', '/contacts/123/meal-plans/456', '/reports'])(
    'redirects the disabled route %s to the sales home',
    path => {
      render(
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            <Route path="/" element={<div>Visão geral comercial</div>} />
            {protectedRoutes.filter(route => route.path !== '/').map(({ path: routePath, element: Page }) => (
              <Route key={routePath} path={routePath} element={createElement(Page)} />
            ))}
          </Routes>
        </MemoryRouter>,
      )

      expect(screen.getByText('Visão geral comercial')).toBeInTheDocument()
    },
  )

  it('keeps the previous contact and report pages available outside sales mode', async () => {
    vi.resetModules()
    vi.doMock('@/config/featureFlags', () => ({
      SELLER_MODE: false,
      PERSONAL_MODE: false,
      COACHING_ONLY: false,
      COACHING_ONLY_ROUTES: [],
    }))
    try {
      const routes = await import('@/config/routes')
      expect(routes.protectedRoutes.find(route => route.path === '/contacts').element).toBe(routes.Contacts)
      expect(routes.protectedRoutes.find(route => route.path === '/reports').element).toBe(routes.FinancialReports)
    } finally {
      vi.doUnmock('@/config/featureFlags')
      vi.resetModules()
    }
  })
})
