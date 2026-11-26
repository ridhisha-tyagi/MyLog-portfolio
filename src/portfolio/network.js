import { portfolioStore } from './store.js'

// No network fallback. Authentication illustrates the UX and never stores credentials.
export function installPortfolioNetwork() {
  let signedIn = true
  const visitor = { user: { email: 'visitor@example.com' } }
  const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } })
  globalThis.fetch = async (url, options = {}) => {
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
}
