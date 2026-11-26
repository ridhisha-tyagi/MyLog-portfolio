import { useEffect, useState } from 'react'
import GuardedForm from './GuardedForm'
import { useDraftGuard } from '../utils/draftGuard'

function DocumentDraft({ draft, current, change, busy }) {
  const [text, setText] = useState(draft.content)
  const stale = draft.base_revision !== current.revision
  useDraftGuard(text !== draft.content, () => setText(draft.content))
  return <article className="prototype-record">
    <h4>{draft.id.startsWith('codex:') ? 'Codex draft' : 'Draft'} against revision {draft.base_revision}</h4>
    <p>{draft.reason}</p>
    {draft.source_commit && <>
      <p>GitHub commit <code>{draft.source_commit.slice(0, 12)}</code></p>
      <p>Changed linked files: {draft.matched_paths.join(', ')}</p>
    </>}
    {stale && <p role="status">This draft is stale. Create a fresh draft from the current revision.</p>}
    {draft.content === draft.base_content && <p>Review the source and edit the draft before approval.</p>}
    <div className="prototype-document-comparison">
      <div><h5>Before</h5><pre className="prototype-context-preview">{draft.base_content}</pre></div>
      <div><h5>Proposed Markdown</h5><pre className="prototype-context-preview">{draft.content}</pre></div>
    </div>
    {!stale && <form className="prototype-form" onSubmit={event => {
      event.preventDefault()
      change(`/drafts/${draft.id}`, 'PATCH', { content: text })
    }}>
      <label>Edit draft<textarea value={text} maxLength={20000} required rows={8} onChange={event => setText(event.target.value)} /></label>
      <button type="submit" className="btn btn-secondary" disabled={busy || text === draft.content}>Save draft edits</button>
    </form>}
    <div className="prototype-inline-actions">
      <button type="button" className="btn btn-primary"
        disabled={busy || stale || text !== draft.content || draft.content === draft.base_content}
        onClick={() => change(`/drafts/${draft.id}/approve`, 'POST', { reviewedContent: draft.content })}>Approve revision</button>
      <button type="button" className="btn btn-secondary" disabled={busy}
        onClick={() => change(`/drafts/${draft.id}/reject`, 'POST', {})}>Reject draft</button>
    </div>
  </article>
}

export default function ProjectDocuments({ projectId, request, signedIn, reviewOnly = false, onRevisionApproved }) {
  const [ownerKey, setOwnerKey] = useState('')
  const [accessKey, setAccessKey] = useState('')
  const [documents, setDocuments] = useState(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const [reload, setReload] = useState(0)
  const base = `/api/projects/${encodeURIComponent(projectId)}/workspace/documents`

  async function load(suffix = '', method = 'GET', body, signal) {
    const response = await (signedIn ? request : fetch)(base + suffix, {
      method, signal: signal || AbortSignal.timeout(10000), cache: 'no-store',
      headers: { ...(signedIn ? {} : { Authorization: `Bearer ${accessKey}` }), ...(body && { 'Content-Type': 'application/json' }) },
      ...(body && { body: JSON.stringify(body) }),
    })
    const result = await response.json().catch(() => null)
    if (!response.ok || !result) throw new Error(result?.error || 'Could not load or save project documents.')
    return result
  }

  useEffect(() => {
    if (!signedIn && !accessKey) return
    const controller = new AbortController()
    setError('')
    load('', 'GET', undefined, AbortSignal.any([controller.signal, AbortSignal.timeout(10000)]))
      .then(result => { if (!controller.signal.aborted) setDocuments(result.documents) })
      .catch(err => { if (!controller.signal.aborted) setError(err.message) })
    return () => controller.abort()
  }, [base, signedIn, request, accessKey, reload])

  async function change(suffix, method, body) {
    if (busy) return false
    setBusy(true)
    setError('')
    setNotice('')
    try {
      await load(suffix, method, body)
      setDocuments((await load()).documents)
      setNotice(suffix.endsWith('/approve') ? 'Revision approved and recorded in Activity.' : 'Document records updated.')
      if (suffix.endsWith('/approve')) onRevisionApproved?.()
      return true
    } catch (err) {
      setError(err.message)
      return false
    } finally {
      setBusy(false)
    }
  }

  const visible = (documents || []).filter(doc => !reviewOnly || doc.drafts.length)
  return <section className="prototype-panel prototype-followup" aria-busy={busy}>
    <h3>{reviewOnly ? 'Document drafts' : 'Project documents'}</h3>
    {error && <p role="alert">{error}</p>}{notice && <p role="status">{notice}</p>}
    {!signedIn && !documents ? <form className="prototype-form" onSubmit={event => {
      event.preventDefault()
      setAccessKey(ownerKey.trim())
      setReload(value => value + 1)
    }}>
      <label>Workspace owner key<input type="password" autoComplete="off" value={ownerKey} required
        onChange={event => setOwnerKey(event.target.value)} /></label>
      <button className="btn btn-secondary">Load documents</button>
    </form> : <>
      <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => setReload(value => value + 1)}>Refresh documents</button>
      {!documents && !error && <p role="status">Loading documents…</p>}
      {documents && !reviewOnly && <details>
        <summary>Add a Markdown document</summary>
        <GuardedForm className="prototype-form" onSubmit={async event => {
          const form = event.currentTarget
          const { paths, ...fields } = Object.fromEntries(new FormData(form))
          const saved = await change('', 'POST', { ...fields, paths: paths.split('\n').map(path => path.trim()).filter(Boolean) })
          if (saved) form.reset()
          return saved
        }}>
          <label>Document title<input name="title" required maxLength={200} /></label>
          <label>Markdown<textarea name="content" required maxLength={20000} rows={8} /></label>
          <label>Linked repository paths (one per line)<textarea name="paths" rows={3} placeholder=".env.example" /></label>
          <button className="btn btn-primary" disabled={busy}>Save initial revision</button>
        </GuardedForm>
      </details>}
      {documents && visible.length === 0 && <p>{reviewOnly ? 'No document drafts are waiting for review.' : 'No documents yet.'}</p>}
      {visible.map(doc => {
        const current = doc.revisions[0]
        return <article key={doc.id} className="prototype-record">
          <h4>{doc.title} · Revision {current.revision}</h4>
          {!reviewOnly && <>
            {doc.paths.length > 0 && <p>{doc.repository} · {doc.paths.join(', ')}</p>}
            <pre className="prototype-context-preview">{current.content}</pre>
            <details key={current.revision}><summary>Draft a revision</summary>
              <GuardedForm className="prototype-form" onSubmit={async event => {
                const form = event.currentTarget
                const saved = await change(`/${doc.id}/drafts`, 'POST', {
                  ...Object.fromEntries(new FormData(form)), baseRevision: current.revision,
                })
                if (saved) form.reset()
                return saved
              }}>
                <label>Reason<input name="reason" required maxLength={1000} /></label>
                <label>Proposed Markdown<textarea name="content" required maxLength={20000} defaultValue={current.content} rows={8} /></label>
                <button className="btn btn-secondary" disabled={busy}>Save as draft</button>
              </GuardedForm>
            </details>
            <details><summary>Revision history</summary>{doc.revisions.map(revision => <div key={revision.revision}>
              <h5>Revision {revision.revision} · {new Date(revision.created_at).toLocaleString()}</h5>
              <pre className="prototype-context-preview">{revision.content}</pre>
            </div>)}</details>
          </>}
          {doc.drafts.map(draft => <DocumentDraft key={draft.id} draft={draft} current={current} change={change} busy={busy} />)}
        </article>
      })}
    </>}
  </section>
}
