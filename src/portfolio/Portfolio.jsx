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
  return <dialog ref={ref} className="portfolio-reset" aria-labelledby="portfolio-reset-title" onCancel={onClose}><section className="prototype-panel"><h2 id="portfolio-reset-title">Reset this portfolio experience?</h2><p>This clears the workspaces and edits saved by this prototype in this browser.</p><div className="prototype-inline-actions"><button autoFocus className="btn btn-secondary" onClick={onClose}>Keep exploring</button><button className="btn btn-primary" onClick={() => { portfolioStore.reset(); window.location.assign('/') }}>Reset experience</button></div></section></dialog>
}

export default function Portfolio() {
  const [emailLink, setEmailLink] = useState('')
  const [confirmReset, setConfirmReset] = useState(false)
  const [storageAvailable, setStorageAvailable] = useState(portfolioStore.storageAvailable)
  useEffect(() => {
    const email = event => setEmailLink(event.detail)
    const saved = () => setStorageAvailable(portfolioStore.storageAvailable)
    window.addEventListener('portfolio-email', email)
    window.addEventListener('portfolio-saved', saved)
    return () => { window.removeEventListener('portfolio-email', email); window.removeEventListener('portfolio-saved', saved) }
  }, [])
  return <>
    <aside className="portfolio-bar" aria-label="Portfolio prototype controls">
      <div><strong>MyLog · Interactive portfolio</strong><span>Explore the workspace, edit a plan and review decisions. Integrations and AI are simulated.</span></div>
      <nav aria-label="Portfolio actions"><a href="/">Workspaces</a><a href="/sign-in">Explore sign-in</a><button onClick={() => setConfirmReset(true)}>Reset experience</button></nav>
    </aside>
    {!storageAvailable && <p className="portfolio-notice" role="status">Browser storage is unavailable. Changes will last for this visit only.</p>}
    {emailLink && <aside className="portfolio-notice" role="status">Simulated inbox · No email was sent. <a href={emailLink}>Open the example email link</a><button onClick={() => setEmailLink('')}>Dismiss</button></aside>}
    {window.location.pathname !== '/' && <p className="portfolio-notice">Authentication preview only. Use fictional details. Passwords are never saved or sent.</p>}
    {confirmReset && <ResetDialog onClose={() => setConfirmReset(false)} />}
    <div className="portfolio-product"><WorkspaceEntry /></div>
  </>
}
