import { useEffect, useState } from 'react'

export default function ProjectTaskEvidence({ projectId, task, request, signedIn }) {
  const [data, setData] = useState(null)
  const [ownerKey, setOwnerKey] = useState('')
  const [accessKey, setAccessKey] = useState('')
  const [refresh, setRefresh] = useState(0)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (!signedIn && !accessKey) return
    const controller = new AbortController()
    const base = `/api/projects/${encodeURIComponent(projectId)}`
    const path = `${base}${signedIn ? '' : '/workspace'}/tasks/${encodeURIComponent(task.id)}/evidence`
    const fetcher = signedIn ? request : fetch
    setLoading(true)
    setError('')
    fetcher(path, {
      cache: 'no-store',
      signal: AbortSignal.any([controller.signal, AbortSignal.timeout(10000)]),
      ...(signedIn ? {} : { headers: { Authorization: `Bearer ${accessKey}` } }),
    }).then(async response => {
      const result = await response.json().catch(() => null)
      if (!response.ok || !Array.isArray(result?.events) || !Array.isArray(result?.reports)) {
        throw new Error(result?.error || 'Task evidence could not be loaded.')
      }
      if (!controller.signal.aborted) setData(result)
    }).catch(err => {
      if (!controller.signal.aborted) {
        setData(null)
        setError(err.message)
      }
    }).finally(() => {
      if (!controller.signal.aborted) setLoading(false)
    })
    return () => controller.abort()
  }, [projectId, task.id, signedIn, accessKey, refresh, request])

  const checks = data?.events.filter(event => ['github_check', 'github_workflow'].includes(event.kind)) || []
  const currentChecks = checks.filter(event => event.latest_commit)
  const conflict = checks.some(event => event.detail.conclusion === 'failure' &&
    (event.outcome_reported || (event.latest_commit && task.completed)))

  return (
    <section className="prototype-linked-records" aria-label="Task evidence" aria-busy={loading}>
      <h4>Task evidence</h4>
      {!signedIn && !data && <form className="prototype-form" onSubmit={event => {
        event.preventDefault()
        setAccessKey(ownerKey.trim())
        setRefresh(value => value + 1)
      }}>
        <label>Workspace owner key<input type="password" autoComplete="off" required value={ownerKey}
          onChange={event => setOwnerKey(event.target.value)} /></label>
        <button type="submit" className="btn btn-secondary" disabled={loading}>Load task evidence</button>
      </form>}
      {(signedIn || data) && <button type="button" className="btn btn-secondary" disabled={loading}
        onClick={() => setRefresh(value => value + 1)}>Refresh evidence</button>}
      {loading && <p role="status">Loading task evidence…</p>}
      {error && <p role="alert">{error}</p>}
      {data && <>
        {conflict && <p role="status">Review needed. A failed GitHub result is linked to reported or marked completion.</p>}
        {!currentChecks.length && <p>{checks.length
          ? 'GitHub results are available for older task-linked commits.'
          : 'No GitHub check results match the latest commit reported for this task.'}</p>}
        {data.reports.length === 0 && <p>No Codex reports are linked to this task.</p>}
        {data.reports.length > 0 && <ul>{data.reports.map(({ id, detail }) => (
          <li key={id}><strong>Codex report · {detail.kind.replaceAll('_', ' ')}</strong> · {detail.summary}
            {detail.commit && <> · <code>{detail.commit.slice(0, 12)}</code></>}</li>
        ))}</ul>}
        {data.events.length > 0 && <ul>{data.events.map(({ id, kind, detail, latest_commit }) => (
          <li key={`${kind}:${id}`}>
            {detail.url ? <a href={detail.url} target="_blank" rel="noreferrer">
              {kind === 'github_pull_request' ? `GitHub PR #${detail.number}` : detail.name || 'GitHub push'}
            </a> : 'Local Git snapshot'}
            {detail.conclusion && ` · ${detail.conclusion.replaceAll('_', ' ')}`}
            {detail.commit && <> · <code>{detail.commit.slice(0, 12)}</code></>}
            {!latest_commit && ' · Older task-linked commit'}
          </li>
        ))}</ul>}
      </>}
    </section>
  )
}
