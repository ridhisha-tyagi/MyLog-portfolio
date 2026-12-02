import { portfolioFetch } from '../portfolio/network.js'

// The server owns enrollment, token validation, and the HttpOnly session cookie.
// GET /session and POST /sign-in return { user: { email }, expiresAt? }.
// Other POST actions return { ok: true } after accepting the operation.
export async function authRequest(action, body, { signal, fetcher = portfolioFetch } = {}) {
  const response = await fetcher(`/api/auth/${action}`, {
    method: body === undefined ? 'GET' : 'POST',
    credentials: 'same-origin',
    cache: 'no-store',
    signal: signal || AbortSignal.timeout(10000),
    ...(body === undefined ? {} : {
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }),
  })

  const data = await response.json().catch(() => null)
  if (!response.ok) {
    const error = new Error(data?.error || 'The email access service could not complete this request.')
    error.status = response.status
    error.code = data?.code
    throw error
  }

  const returnsSession = action === 'session' || action === 'sign-in'
  const valid = returnsSession
    ? typeof data?.user?.email === 'string' && data.user.email.length > 0
    : data?.ok === true
  if (!valid) throw new Error('The email access service returned an unexpected response.')
  return data
}
