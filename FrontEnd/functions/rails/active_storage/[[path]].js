// Repassa arquivos do Active Storage (fotos de produto, comprovantes) ao Rails.
// Sem isso o Pages responde com o index.html no lugar da imagem.
export async function onRequest(context) {
  const { request, env } = context
  const url = new URL(request.url)

  if (!env.BACKEND_URL) return new Response('BACKEND_URL not configured', { status: 503 })

  const headers = new Headers(request.headers)
  headers.set('Host', new URL(env.BACKEND_URL).hostname)
  headers.set('X-Forwarded-For', request.headers.get('CF-Connecting-IP') || '')
  headers.set('X-Forwarded-Host', url.hostname)
  headers.set('X-Forwarded-Proto', 'https')

  const init = { method: request.method, headers, redirect: 'manual' }
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    init.body = request.body
    init.duplex = 'half'
  }

  // O redirect do Rails (blob -> disco) é seguido pelo navegador, por esta mesma função.
  return fetch(`${env.BACKEND_URL}${url.pathname}${url.search}`, init)
}
