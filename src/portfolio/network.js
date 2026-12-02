import { portfolioStore } from './store.js'

// No network fallback. Authentication illustrates the UX and never stores credentials.
let signedIn = true
const visitor = { user: { email: 'visitor@example.com' } }
const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } })

export async function portfolioFetch(url, options = {}) {
  const path = new URL(String(url), globalThis.location?.origin || 'https://portfolio.local').pathname
  if (path === '/api/auth/config') return json({ requireSession: true })
  if (path === '/api/auth/session') return signedIn ? json(visitor) : json({ error: 'Sign in to continue.' }, 401)
  if (path.startsWith('/api/auth/')) {
    const action = path.split('/').at(-1)
    if (action === 'sign-in') { signedIn = true; return json(visitor) }
    if (action === 'sign-out') { signedIn = false; return json({ ok: true }) }
    if (['sign-up', 'resend-verification', 'forgot-password'].includes(action)) {
      const next = action === 'forgot-password' ? 'reset-password' : 'verify-email'
      globalThis.dispatchEvent?.(new CustomEvent('portfolio-email', { detail: `/${next}?token=portfolio-example` }))
      return json({ ok: true })
    }
    if (['verify-email', 'reset-password'].includes(action)) return json({ ok: true })
    return json({ error: 'Unknown preview action.' }, 404)
  }
  return portfolioStore.request(path, options)
}

export function installPortfolioNetwork() {
  signedIn = true
  try {
    Object.defineProperty(globalThis, 'fetch', {
      value: portfolioFetch,
      writable: true,
      enumerable: true,
      configurable: true,
    })
  } catch {
    // Some environments define fetch as a non-configurable getter; callers also import portfolioFetch directly.
  }
}
