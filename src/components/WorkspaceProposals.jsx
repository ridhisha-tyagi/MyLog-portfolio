import { useState } from 'react'
import { portfolioFetch } from '../portfolio/network.js'

export default function WorkspaceProposals({ projectId, onProjectSaved }) {
  const [ownerKey, setOwnerKey] = useState('')
  const [proposals, setProposals] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [selected, setSelected] = useState({})

  async function load(path, method, body) {
    setBusy(true)
    setError('')
    setNotice('')
    const route = `/api/projects/${encodeURIComponent(projectId)}/workspace`
    async function request(path, method, body) {
      const response = await portfolioFetch(route + path, {
        method, cache: 'no-store', signal: AbortSignal.timeout(10000),
        headers: { Authorization: `Bearer ${ownerKey.trim()}`, ...(body && { 'Content-Type': 'application/json' }) },
        ...(body && { body: JSON.stringify(body) }),
      })
      if (response.status === 204) return null
      const result = await response.json().catch(() => null)
      if (!response.ok || !result) throw new Error(result?.error || 'Could not load workspace proposals.')
      return result
    }
    try {
      if (path) {
        const result = await request(path, method, body)
        if (result?.project?.id === projectId) {
          onProjectSaved(result.project)
          setNotice('The approved change was saved and recorded in Activity.')
        }
      }
      const [codex, ci] = await Promise.all([request('/codex', 'GET'), request('/ci-proposals', 'GET')])
      setProposals({ codex: codex.proposals, ci: ci.proposals })
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="prototype-panel" aria-busy={busy}>
      <h3>Workspace proposals</h3>
      {error && <p role="alert">{error}</p>}
      {notice && <p role="status">{notice}</p>}
      {proposals === null ? (
        <form onSubmit={event => { event.preventDefault(); load() }}>
          <label htmlFor="codex-review-owner-key">Workspace owner key</label>
          <input id="codex-review-owner-key" className="record-input" type="password" autoComplete="off"
            value={ownerKey} onChange={event => setOwnerKey(event.target.value)} required />
          <button className="btn btn-secondary" disabled={busy}>Load workspace proposals</button>
        </form>
      ) : (
        <>
          <button className="btn btn-secondary" disabled={busy} onClick={() => load()}>Refresh workspace proposals</button>
          <h4>GitHub CI</h4>
          {proposals.ci.length === 0 && <p>No CI blockers are waiting for review.</p>}
          {proposals.ci.map(({ id, change, stale }) => (
            <div key={id} className="history-entry-content">
              <h5>{change.taskTitle}</h5>
              <p><a href={change.url} target="_blank" rel="noreferrer">View GitHub result</a> · {change.commit.slice(0, 12)}</p>
              <label className="prototype-checkbox-label">
                <input type="checkbox" checked={Boolean(selected[id])} disabled={busy || Boolean(stale)}
                  onChange={event => setSelected({ ...selected, [id]: event.target.checked })} />
                <span><strong>Add blocker</strong> · {change.description}</span>
              </label>
              <p>{change.generatedBy === 'organizer' ? 'AI-suggested next step' : 'Suggested next step'} · {change.resolutionNeeded}</p>
              {Boolean(stale) && <p>The project changed after this draft was prepared. Check the current task before proceeding.</p>}
              <div className="prototype-inline-actions">
                <button className="btn btn-primary" disabled={busy || Boolean(stale) || !selected[id]}
                  onClick={() => load(`/ci-proposals/${encodeURIComponent(id)}/apply`, 'POST')}>Apply selected change</button>
                <button className="btn btn-secondary" disabled={busy}
                  onClick={() => load(`/ci-proposals/${encodeURIComponent(id)}`, 'DELETE')}>Dismiss proposal</button>
              </div>
            </div>
          ))}
          <h4>Codex</h4>
          {proposals.codex.length === 0 && <p>No Codex proposals are waiting for review.</p>}
          {proposals.codex.map(({ id, change, stale }) => (
            <div key={id} className="history-entry-content">
              <h4>{change.before.title}</h4>
              {[
                ['title', change.title && `Title: ${change.title}`],
                ['completed', typeof change.completed === 'boolean' &&
                  `Completion: ${change.before.completed ? 'Done' : 'Open'} → ${change.completed ? 'Reported complete' : 'Open'}`],
              ].filter(([, label]) => label).map(([field, label]) => (
                <label key={field} className="prototype-checkbox-label">
                  <input type="checkbox" disabled={busy || Boolean(stale)} checked={Boolean(selected[`codex:${id}:${field}`])}
                    onChange={event => setSelected({ ...selected, [`codex:${id}:${field}`]: event.target.checked })} />
                  <span>{label}</span>
                </label>
              ))}
              <p>{change.reason}</p>
              {Boolean(stale) && <p>The project changed after Codex drafted this proposal. Check the current task in Plan.</p>}
              <div className="prototype-inline-actions">
                <button className="btn btn-primary" disabled={busy || Boolean(stale) || !['title', 'completed'].some(field => selected[`codex:${id}:${field}`])}
                  onClick={() => load(`/codex/proposals/${encodeURIComponent(id)}/apply`, 'POST', {
                    selected: ['title', 'completed'].filter(field => selected[`codex:${id}:${field}`]),
                  })}>Apply selected changes</button>
                <button className="btn btn-secondary" disabled={busy}
                  onClick={() => load(`/codex/proposals/${encodeURIComponent(id)}`, 'DELETE')}>Dismiss proposal</button>
              </div>
            </div>
          ))}
        </>
      )}
    </section>
  )
}
