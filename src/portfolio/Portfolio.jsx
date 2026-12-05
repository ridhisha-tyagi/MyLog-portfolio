import { useEffect, useRef, useState } from 'react'
import WorkspaceEntry from '../auth/WorkspaceEntry.jsx'
import { portfolioStore } from './store.js'
import './portfolio.css'

function ResetDialog({ onClose }) {
  const ref = useRef(null)
  useEffect(() => {
    const previous = document.activeElement
    const dialog = ref.current
    dialog.showModal()
    return () => { dialog.close(); previous?.focus() }
  }, [])
  return <dialog ref={ref} className="portfolio-reset" aria-labelledby="portfolio-reset-title" onCancel={onClose}><section className="prototype-panel"><h2 id="portfolio-reset-title">Reset this interactive frontend demo?</h2><p>This clears the workspaces and edits saved by this demo in this browser.</p><div className="prototype-inline-actions"><button autoFocus className="btn btn-secondary" onClick={onClose}>Keep exploring</button><button className="btn btn-primary" onClick={() => { portfolioStore.reset(); window.location.assign('/') }}>Reset experience</button></div></section></dialog>
}

const VALID_THEMES = ['sakura-light', 'sakura-dark', 'sapphire', 'crimson']

function readRouteSnapshot() {
  const pathname = window.location.pathname
  const params = new URLSearchParams(window.location.search)
  return {
    pathname,
    view: params.get('view') || '',
    project: params.get('project') || params.get('mylog_project') || '',
  }
}

export default function Portfolio() {
  const [emailLink, setEmailLink] = useState('')
  const [confirmReset, setConfirmReset] = useState(false)
  const [storageAvailable, setStorageAvailable] = useState(portfolioStore.storageAvailable)
  const [route, setRoute] = useState(readRouteSnapshot)

  useEffect(() => {
    try {
      const savedTheme = localStorage.getItem('mylog_theme')
      if (VALID_THEMES.includes(savedTheme)) {
        document.documentElement.setAttribute('data-theme', savedTheme)
      }
    } catch {}
  }, [])

  useEffect(() => {
    const email = event => setEmailLink(event.detail)
    const saved = () => setStorageAvailable(portfolioStore.storageAvailable)
    const syncRoute = () => setRoute(readRouteSnapshot())
    window.addEventListener('portfolio-email', email)
    window.addEventListener('portfolio-saved', saved)
    window.addEventListener('mylog-route-change', syncRoute)
    window.addEventListener('popstate', syncRoute)
    return () => {
      window.removeEventListener('portfolio-email', email)
      window.removeEventListener('portfolio-saved', saved)
      window.removeEventListener('mylog-route-change', syncRoute)
      window.removeEventListener('popstate', syncRoute)
    }
  }, [])

  function handlePortfolioNav(event, target) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return
    if (window.location.pathname !== '/') return
    event.preventDefault()
    window.dispatchEvent(new CustomEvent('mylog-navigate', { detail: { target } }))
  }

  function handleSignInClick() {
    if (window.location.pathname === '/' && window.location.search) {
      try {
        sessionStorage.setItem('mylog_return_search', window.location.search)
      } catch {}
    }
  }

  const isWelcomeActive = route.pathname === '/' && !route.project && route.view !== 'workspaces'
  const isWorkspacesActive = route.pathname === '/' && !route.project && route.view === 'workspaces'

  return <>
    <aside className="portfolio-bar" aria-label="Interactive frontend demo controls">
      <div><strong>MyLog · Interactive frontend demo</strong><span>Explore the workspace, edit a plan and review decisions. Integrations and AI are simulated.</span></div>
      <nav aria-label="Frontend demo actions">
        <a
          href="/"
          className={isWelcomeActive ? 'is-active' : undefined}
          aria-current={isWelcomeActive ? 'page' : undefined}
          onClick={event => handlePortfolioNav(event, 'welcome')}
        >
          Welcome
        </a>
        <a
          href="/?view=workspaces"
          className={isWorkspacesActive ? 'is-active' : undefined}
          aria-current={isWorkspacesActive ? 'page' : undefined}
          onClick={event => handlePortfolioNav(event, 'workspaces')}
        >
          Workspaces
        </a>
        <a href="/sign-in" onClick={handleSignInClick}>Explore sign-in</a>
        <button type="button" onClick={() => setConfirmReset(true)}>Reset experience</button>
      </nav>
    </aside>
    {!storageAvailable && <p className="portfolio-notice" role="status">Browser storage is unavailable. Changes will last for this visit only.</p>}
    {emailLink && <aside className="portfolio-notice" role="status">Simulated inbox · No email was sent. <a href={emailLink}>Open the example email link</a><button onClick={() => setEmailLink('')}>Dismiss</button></aside>}
    {route.pathname !== '/' && <p className="portfolio-notice">Authentication preview only. Use fictional details. Passwords are never saved or sent.</p>}
    {confirmReset && <ResetDialog onClose={() => setConfirmReset(false)} />}
    <div className="portfolio-product"><WorkspaceEntry /></div>
  </>
}

