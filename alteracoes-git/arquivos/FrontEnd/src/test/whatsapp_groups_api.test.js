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

describe('WhatsApp Groups API methods', () => {
  let apiService

  beforeEach(async () => {
    localStorageMock.clear()
    vi.clearAllMocks()
    vi.resetModules()
    const mod = await import('../lib/api.js')
    apiService = mod.apiService
    apiService.setToken('test-token')
  })

  describe('getWhatsappGroups', () => {
    it('calls GET /whatsapp_groups', async () => {
      mockFetch([])
      await apiService.getWhatsappGroups()
      expect(fetch).toHaveBeenCalledWith(
        expect.stringContaining('/whatsapp_groups'),
        expect.not.objectContaining({ method: 'PATCH' })
      )
    })

    it('returns the groups array', async () => {
      const groups = [{ id: 1, name: 'Promoção Verão', monitored: true }]
      mockFetch(groups)
      const result = await apiService.getWhatsappGroups()
      expect(result).toEqual(groups)
    })
  })

  describe('updateWhatsappGroup', () => {
    it('calls PATCH with the whatsapp_group payload', async () => {
      mockFetch({ id: 1, monitored: true })
      await apiService.updateWhatsappGroup(1, { monitored: true })
      const [url, opts] = fetch.mock.calls[0]
      expect(url).toContain('/whatsapp_groups/1')
      expect(opts.method).toBe('PATCH')
      expect(JSON.parse(opts.body)).toEqual({ whatsapp_group: { monitored: true } })
    })
  })

  describe('syncWhatsappGroupNames', () => {
    it('calls POST /whatsapp_groups/sync_names', async () => {
      mockFetch({ success: true })
      await apiService.syncWhatsappGroupNames()
      const [url, opts] = fetch.mock.calls[0]
      expect(url).toContain('/whatsapp_groups/sync_names')
      expect(opts.method).toBe('POST')
    })
  })

  describe('getWhatsappGroupMessages', () => {
    it('calls GET with the group id and a default limit', async () => {
      mockFetch([])
      await apiService.getWhatsappGroupMessages(7)
      expect(fetch).toHaveBeenCalledWith(
        expect.stringContaining('/whatsapp_groups/7/messages?limit=50'),
        expect.anything()
      )
    })
  })

  describe('summarizeWhatsappGroup', () => {
    it('calls POST /whatsapp_groups/:id/summarize', async () => {
      mockFetch({ summary_text: 'Resumo', highlights: [] })
      await apiService.summarizeWhatsappGroup(7)
      const [url, opts] = fetch.mock.calls[0]
      expect(url).toContain('/whatsapp_groups/7/summarize')
      expect(opts.method).toBe('POST')
    })

    it('returns the generated summary', async () => {
      const summary = { summary_text: 'Resumo gerado', highlights: [] }
      mockFetch(summary)
      const result = await apiService.summarizeWhatsappGroup(7)
      expect(result).toEqual(summary)
    })
  })

  describe('getWhatsappGroupSummaries', () => {
    it('calls GET /whatsapp_groups/:id/summaries', async () => {
      mockFetch([])
      await apiService.getWhatsappGroupSummaries(7)
      expect(fetch).toHaveBeenCalledWith(
        expect.stringContaining('/whatsapp_groups/7/summaries'),
        expect.anything()
      )
    })
  })

  describe('sendWhatsappGroupReply', () => {
    it('calls POST /whatsapp_groups/:id/send_reply with the approved body', async () => {
      mockFetch({ success: true })
      await apiService.sendWhatsappGroupReply(7, 'Temos disponível!')
      const [url, opts] = fetch.mock.calls[0]
      expect(url).toContain('/whatsapp_groups/7/send_reply')
      expect(opts.method).toBe('POST')
      expect(JSON.parse(opts.body)).toEqual({ body: 'Temos disponível!' })
    })
  })

  describe('confirmWhatsappSale', () => {
    it('calls POST /whatsapp_group_messages/:id/confirm_sale with product and quantity', async () => {
      mockFetch({ success: true, stock_quantity: 9 })
      await apiService.confirmWhatsappSale(55, 3, 2)
      const [url, opts] = fetch.mock.calls[0]
      expect(url).toContain('/whatsapp_group_messages/55/confirm_sale')
      expect(opts.method).toBe('POST')
      expect(JSON.parse(opts.body)).toEqual({ product_id: 3, quantity: 2 })
    })
  })
})
