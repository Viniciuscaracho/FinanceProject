import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { Products } from '../pages/Products'
import { apiService } from '../lib/api'

vi.mock('../lib/api', () => ({
  apiService: {
    getProducts: vi.fn(),
    createProduct: vi.fn(),
    updateProduct: vi.fn(),
    deleteProduct: vi.fn(),
    uploadProductImage: vi.fn(),
  },
}))

window.confirm = vi.fn(() => true)

describe('Products page', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('shows example products and a demo banner when there are no products yet', async () => {
    apiService.getProducts.mockResolvedValue([])
    render(<Products />)

    expect(await screen.findByText(/você está vendo um exemplo/i)).toBeInTheDocument()
    expect(screen.getByText('Retatrutida')).toBeInTheDocument()
    expect(screen.getByText('Tirzepatida')).toBeInTheDocument()
    expect(screen.queryByTitle('Editar')).not.toBeInTheDocument()
  })

  it('renders existing products with their keywords and price', async () => {
    apiService.getProducts.mockResolvedValue([
      {
        id: 1, name: 'Retatrutida', keywords: ['retatrutida', 'reta'],
        auto_reply_text: 'Temos disponível!', stock_quantity: 10,
        selling_price: { cents: 15000, currency: 'BRL', formatted: 'R$ 150,00' },
        image_url: null,
      },
    ])

    render(<Products />)

    expect(await screen.findByText('Retatrutida')).toBeInTheDocument()
    expect(screen.getByText('reta')).toBeInTheDocument()
    expect(screen.getByText('R$ 150,00')).toBeInTheDocument()
    expect(screen.getByText(/sem foto/i)).toBeInTheDocument()
  })

  it('creates a product with keywords typed as tags', async () => {
    apiService.getProducts.mockResolvedValue([])
    apiService.createProduct.mockResolvedValue({ id: 5, name: 'Tirzepatida' })

    render(<Products />)
    await screen.findByText(/você está vendo um exemplo/i)

    fireEvent.click(screen.getByRole('button', { name: /novo produto/i }))

    fireEvent.change(screen.getByLabelText(/nome do produto/i), { target: { value: 'Tirzepatida' } })
    fireEvent.change(screen.getByPlaceholderText(/digite e aperte enter/i), { target: { value: 'tirze' } })
    fireEvent.keyDown(screen.getByPlaceholderText(/digite e aperte enter/i), { key: 'Enter' })
    fireEvent.change(screen.getByLabelText(/texto que acompanha a foto/i), { target: { value: 'Temos Tirzepatida!' } })

    fireEvent.click(screen.getByRole('button', { name: /^salvar$/i }))

    await waitFor(() => {
      expect(apiService.createProduct).toHaveBeenCalledWith(expect.objectContaining({
        name: 'Tirzepatida',
        keywords: ['tirze'],
        auto_reply_text: 'Temos Tirzepatida!',
      }))
    })
  })

  it('shows a validation error when the name is blank', async () => {
    apiService.getProducts.mockResolvedValue([])
    render(<Products />)
    await screen.findByText(/você está vendo um exemplo/i)

    fireEvent.click(screen.getByRole('button', { name: /novo produto/i }))
    fireEvent.click(screen.getByRole('button', { name: /^salvar$/i }))

    expect(await screen.findByText(/dá um nome/i)).toBeInTheDocument()
    expect(apiService.createProduct).not.toHaveBeenCalled()
  })

  it('uploads the selected image after creating the product', async () => {
    apiService.getProducts.mockResolvedValue([])
    apiService.createProduct.mockResolvedValue({ id: 7, name: 'Semaglutida' })

    render(<Products />)
    await screen.findByText(/você está vendo um exemplo/i)

    fireEvent.click(screen.getByRole('button', { name: /novo produto/i }))
    fireEvent.change(screen.getByLabelText(/nome do produto/i), { target: { value: 'Semaglutida' } })

    const file = new File(['fake'], 'produto.png', { type: 'image/png' })
    fireEvent.change(document.getElementById('product-image'), { target: { files: [file] } })

    fireEvent.click(screen.getByRole('button', { name: /^salvar$/i }))

    await waitFor(() => {
      expect(apiService.uploadProductImage).toHaveBeenCalledWith(7, file)
    })
  })

  it('deletes a product after confirmation', async () => {
    apiService.getProducts.mockResolvedValue([
      { id: 1, name: 'Retatrutida', keywords: [], selling_price: { cents: 0 } },
    ])
    apiService.deleteProduct.mockResolvedValue({})

    render(<Products />)
    await screen.findByText('Retatrutida')

    fireEvent.click(screen.getByTitle('Excluir'))

    await waitFor(() => {
      expect(apiService.deleteProduct).toHaveBeenCalledWith(1)
    })
  })
})
