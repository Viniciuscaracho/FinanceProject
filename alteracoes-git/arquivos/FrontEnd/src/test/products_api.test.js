import { describe, it, expect, vi, beforeEach } from 'vitest'

const localStorageMock = (() => {
  let store = {}
  return {
    getItem: (key) => store[key] ?? null,
    setItem: (key, value) => { store[key] = String(value) },
    removeItem: (key) => { delete store[key] },
    clear: () => { store = {} },
  }
})()
Object.defineProperty(global, 'localStorage', { value: localStorageMock })

global.fetch = vi.fn()

function mockFetch(body, status = 200) {
  const json = JSON.stringify(body)
  global.fetch.mockResolvedValueOnce({
    ok: status < 400,
    status,
    text: async () => json,
    json: async () => body,
    headers: { get: () => 'application/json' },
  })
}

describe('Products API methods', () => {
  let apiService

  beforeEach(async () => {
    localStorageMock.clear()
    vi.clearAllMocks()
    vi.resetModules()
    const mod = await import('../lib/api.js')
    apiService = mod.apiService
    apiService.setToken('test-token')
  })

  describe('getProducts', () => {
    it('calls GET /products', async () => {
      mockFetch([])
      await apiService.getProducts()
      expect(fetch).toHaveBeenCalledWith(expect.stringContaining('/products'), expect.anything())
    })
  })

  describe('createProduct', () => {
    it('calls POST with the product payload', async () => {
      mockFetch({ id: 1, name: 'Retatrutida' }, 201)
      await apiService.createProduct({ name: 'Retatrutida', keywords: ['reta'] })
      const [url, opts] = fetch.mock.calls[0]
      expect(url).toContain('/products')
      expect(opts.method).toBe('POST')
      expect(JSON.parse(opts.body)).toEqual({ product: { name: 'Retatrutida', keywords: ['reta'] } })
    })
  })

  describe('updateProduct', () => {
    it('calls PATCH with the product payload', async () => {
      mockFetch({ id: 1, name: 'Retatrutida' })
      await apiService.updateProduct(1, { auto_reply_text: 'novo texto' })
      const [url, opts] = fetch.mock.calls[0]
      expect(url).toContain('/products/1')
      expect(opts.method).toBe('PATCH')
      expect(JSON.parse(opts.body)).toEqual({ product: { auto_reply_text: 'novo texto' } })
    })
  })

  describe('deleteProduct', () => {
    it('calls DELETE /products/:id', async () => {
      mockFetch({})
      await apiService.deleteProduct(1)
      const [url, opts] = fetch.mock.calls[0]
      expect(url).toContain('/products/1')
      expect(opts.method).toBe('DELETE')
    })
  })

  describe('uploadProductImage', () => {
    it('sends a multipart request without forcing a Content-Type header', async () => {
      global.fetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({ id: 1, image_url: 'http://example.com/image.png' }),
      })

      const file = new File(['fake'], 'produto.png', { type: 'image/png' })
      const result = await apiService.uploadProductImage(1, file)

      const [url, opts] = fetch.mock.calls[0]
      expect(url).toContain('/products/1/upload_image')
      expect(opts.method).toBe('PATCH')
      expect(opts.body).toBeInstanceOf(FormData)
      expect(opts.headers['Content-Type']).toBeUndefined()
      expect(result.image_url).toBe('http://example.com/image.png')
    })

    it('throws with the server error message when the upload fails', async () => {
      global.fetch.mockResolvedValueOnce({
        ok: false,
        json: async () => ({ error: 'Nenhuma imagem enviada' }),
      })

      const file = new File(['fake'], 'produto.png', { type: 'image/png' })
      await expect(apiService.uploadProductImage(1, file)).rejects.toThrow('Nenhuma imagem enviada')
    })
  })
})
