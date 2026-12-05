import { useEffect, useState } from 'react'
import App from '../App'
import EmailAccess, { isEmailAccessPath } from './EmailAccess'
import { authRequest } from './api'
import { portfolioFetch } from '../portfolio/network.js'

export default function WorkspaceEntry() {
  if (window.location.pathname === '/status') {
    return (
      <main className="email-access">
        <section className="prototype-panel email-access-card">
          <h1>Status unavailable</h1>
          <p>Published status links are unavailable in this local portfolio preview.</p>
          <a href="/?view=workspaces">Return to workspaces</a>
        </section>
      </main>
    )
  }
  return <OwnerWorkspaceEntry />
}

function OwnerWorkspaceEntry() {
  const [path, setPath] = useState(() => window.location.pathname)
  const [requireSession, setRequireSession] = useState(null)
  const [session, setSession] = useState(null)
  const [checking, setChecking] = useState(!isEmailAccessPath(path))
  const [attempt, setAttempt] = useState(0)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [signingOut, setSigningOut] = useState(false)

  function showSignIn(message) {
    setSession(null)
    setError('')
    setNotice(message)
    window.history.replaceState(null, '', '/sign-in')
    setPath('/sign-in')
  }

  useEffect(() => {
    if (isEmailAccessPath(path)) return
    const controller = new AbortController()
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(10000)])
    setChecking(true)
    setError('')
    portfolioFetch('/api/auth/config', { cache: 'no-store', signal })
      .then(async response => {
        if (!response.ok) throw new Error('Access configuration unavailable.')
        const config = await response.json()
        if (typeof config.requireSession !== 'boolean') throw new Error('Invalid access configuration.')
        if (controller.signal.aborted) return null
        setRequireSession(config.requireSession)
        return config.requireSession ? authRequest('session', undefined, { signal }) : null
      })
      .then(result => { if (!controller.signal.aborted) setSession(result) })
      .catch(requestError => {
        if (controller.signal.aborted) return
        if (requestError.status === 401) showSignIn('')
        else setError('Could not check your session. Try again to open your workspace.')
      })
      .finally(() => { if (!controller.signal.aborted) setChecking(false) })
    return () => controller.abort()
  }, [attempt])

  useEffect(() => {
    const expiry = Date.parse(session?.expiresAt)
    if (!Number.isFinite(expiry)) return
    function checkExpiry() {
      if (Date.now() >= expiry) showSignIn('Your session expired. Sign in to continue.')
    }
    const timer = window.setTimeout(checkExpiry, Math.min(Math.max(0, expiry - Date.now()), 2147483647))
    document.addEventListener('visibilitychange', checkExpiry)
    return () => {
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', checkExpiry)
    }
  }, [session?.expiresAt])

  async function signOut() {
    if (signingOut) return
    setSigningOut(true)
    setError('')
    try {
      await authRequest('sign-out', {})
      showSignIn('Signed out.')
    } catch (requestError) {
      if (requestError.status === 401) showSignIn('Your session has ended.')
      else setError('Could not sign out. Please try again.')
    } finally {
      setSigningOut(false)
    }
  }

  if (session) {
    return <>
      {error && <p className="email-access-error" role="alert">{error}</p>}
      <App ownerEmail={session.user.email} onSignOut={signOut} signingOut={signingOut}
        onSessionExpired={() => showSignIn('Your session expired. Sign in to continue.')} />
    </>
  }
  if (checking || error) {
    return <main className="email-access">
      <section className="prototype-panel email-access-card">
        <h1>Open your workspace</h1>
        {checking ? <p role="status">Checking your session…</p> : <>
          <p role="alert">{error}</p>
          <button className="btn btn-primary" onClick={() => setAttempt(value => value + 1)}>Retry</button>
          <a href="/sign-in">Go to sign in</a>
        </>}
      </section>
    </main>
  }
  if (requireSession === false && !isEmailAccessPath(path)) return <App />
  return <EmailAccess key={path} path={path} notice={notice}
    token={new URLSearchParams(window.location.search).get('token')}
    onSignedIn={result => {
      let nextSearch = ''
      try {
        nextSearch = sessionStorage.getItem('mylog_return_search') || ''
        sessionStorage.removeItem('mylog_return_search')
      } catch {}
      window.history.replaceState(null, '', `/${nextSearch}`)
      window.dispatchEvent(new CustomEvent('mylog-route-change'))
      setPath('/')
      setNotice('')
      setSession(result)
    }} />
}
