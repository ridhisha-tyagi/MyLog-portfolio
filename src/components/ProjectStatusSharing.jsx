import { useEffect, useState } from 'react'
import { projectTasks } from '../prototype/workspace'
import { portfolioFetch } from '../portfolio/network.js'

function StatusSnapshot({ snapshot, publishedAt }) {
  return <article className="prototype-recipient-card">
    <span className="spec-tag">MYLOG · READ-ONLY STATUS</span>
    <h2>{snapshot.projectName}</h2>
    <p>{publishedAt ? `Published ${new Date(publishedAt).toLocaleString()}` : 'Preview of the status page'}</p>
    {snapshot.goal !== undefined && <section><h3>Project goal</h3><p>{snapshot.goal || 'No goal recorded.'}</p></section>}
    {snapshot.milestones && <section><h3>Milestone progress</h3>
      {snapshot.milestones.length ? <ul>{snapshot.milestones.map((item, index) => (
        <li key={index}>{item.title} · {item.complete} of {item.total} tasks marked complete</li>
      ))}</ul> : <p>No milestones recorded.</p>}
    </section>}
    {snapshot.tasks && <section><h3>Selected work</h3><ul>{snapshot.tasks.map((task, index) => (
      <li key={index}>{task.title} · {task.completed ? 'Marked complete' : 'Open'}</li>
    ))}</ul></section>}
    {snapshot.nextSteps && <section><h3>Next steps</h3><p className="prototype-preserve-lines">{snapshot.nextSteps}</p></section>}
  </article>
}

export function PublicStatusPage() {
  const [result, setResult] = useState(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    const token = window.location.hash.slice(1)
    if (!/^[\w-]{43}$/.test(token)) { setFailed(true); return }
    const controller = new AbortController()
    portfolioFetch('/api/status', { headers: { Authorization: `Bearer ${token}` }, cache: 'no-store', credentials: 'omit',
      signal: AbortSignal.any([controller.signal, AbortSignal.timeout(10000)]) })
      .then(async response => {
        if (!response.ok) throw new Error('Status unavailable')
        const payload = await response.json()
        if (!controller.signal.aborted) setResult(payload)
      })
      .catch(() => { if (!controller.signal.aborted) setFailed(true) })
    return () => controller.abort()
  }, [])
  return <main className="email-access">
    {result ? <StatusSnapshot {...result} /> : <section className="prototype-panel email-access-card">
      <h1>{failed ? 'Status unavailable' : 'Loading project status'}</h1>
      {failed && <p>This link is invalid, revoked, or temporarily unavailable.</p>}
    </section>}
  </main>
}

export default function ProjectStatusSharing({ project, request, signedIn }) {
  const [selection, setSelection] = useState({ goal: false, milestones: false, taskIds: [], nextSteps: '' })
  const [preview, setPreview] = useState(null)
  const [active, setActive] = useState(undefined)
  const [shareUrl, setShareUrl] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const tasks = projectTasks(project)
  const base = `/api/projects/${encodeURIComponent(project.id)}/status-sharing`

  async function load(path = '', method = 'GET', body, signal) {
    const response = await request(base + path, {
      method, signal: signal || AbortSignal.timeout(10000), cache: 'no-store',
      ...(body && { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
    })
    if (response.status === 204) return null
    const result = await response.json().catch(() => null)
    if (!response.ok || !result) throw new Error(result?.error || 'Could not load or save project status.')
    return result
  }

  useEffect(() => {
    if (!signedIn) return
    const controller = new AbortController()
    load('', 'GET', undefined, AbortSignal.any([controller.signal, AbortSignal.timeout(10000)]))
      .then(result => { if (!controller.signal.aborted) setActive(result.active) })
      .catch(err => { if (!controller.signal.aborted) setError(err.message) })
    return () => controller.abort()
  }, [base, signedIn, request])

  function change(fields) {
    setSelection(previous => ({ ...previous, ...fields }))
    setPreview(null)
  }
  async function run(action) {
    setBusy(true)
    setError('')
    setNotice('')
    try {
      if (action === 'preview') {
        setPreview(null)
        setPreview(await load('/preview', 'POST', selection))
      } else if (action === 'publish') {
        const result = await load('/publish', 'POST', { selection, previewHash: preview.previewHash })
        setActive(result.active)
        setShareUrl(new URL(`/status#${result.token}`, window.location.origin).href)
        setPreview(null)
        setNotice('Status link published. Copy it before leaving this page.')
      } else if (active) {
        await load(`/${encodeURIComponent(active.id)}`, 'DELETE')
        setActive((await load()).active)
        setShareUrl('')
        setNotice('Status link revoked.')
      }
    } catch (err) {
      setError(err.message)
      if (action === 'publish') setPreview(null)
    } finally { setBusy(false) }
  }
  return <section className="prototype-panel prototype-followup" aria-label="Share project status" aria-busy={busy}>
    <h2>Share project status</h2>
    {!signedIn ? <p>Enable owner sign-in to publish a read-only status link.</p> : <>
      <p>Anyone with the link can read the published snapshot. Review your selections before publishing.</p>
      {error && <p role="alert">{error}</p>}{notice && <p role="status">{notice}</p>}
      {active && <div className="prototype-record">
        <p>Active snapshot · {new Date(active.published_at).toLocaleString()}</p>
        <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => run('revoke')}>Revoke status link</button>
        {shareUrl && <label className="prototype-form">Read-only link
          <input value={shareUrl} readOnly onFocus={event => event.target.select()} />
        </label>}
      </div>}
      <fieldset className="prototype-form" disabled={busy}>
        <legend>Include in the snapshot</legend>
        <label className="prototype-checkbox-label"><input type="checkbox" checked={selection.goal}
          onChange={event => change({ goal: event.target.checked })} /> Project goal</label>
        <label className="prototype-checkbox-label"><input type="checkbox" checked={selection.milestones}
          onChange={event => change({ milestones: event.target.checked })} /> Milestone progress</label>
        {tasks.length > 0 && <details><summary>Select tasks ({selection.taskIds.length} of 25 selected)</summary>
          {tasks.map(task => <label className="prototype-checkbox-label" key={task.id}>
            <input type="checkbox" checked={selection.taskIds.includes(task.id)}
              disabled={selection.taskIds.length >= 25 && !selection.taskIds.includes(task.id)}
              onChange={event => change({ taskIds: event.target.checked ? [...selection.taskIds, task.id]
                : selection.taskIds.filter(id => id !== task.id) })} /> {task.title}
          </label>)}
        </details>}
        <label>Public next steps (optional)<textarea rows={3} maxLength={2000} value={selection.nextSteps}
          onChange={event => change({ nextSteps: event.target.value })} /></label>
        <button type="button" className="btn btn-secondary" onClick={() => run('preview')}>Preview status page</button>
      </fieldset>
      {preview && <div className="prototype-record">
        <StatusSnapshot snapshot={preview.snapshot} />
        <button type="button" className="btn btn-primary" disabled={busy || active === undefined}
          onClick={() => run('publish')}>{active ? 'Replace active link and publish' : 'Publish status link'}</button>
      </div>}
    </>}
  </section>
}
