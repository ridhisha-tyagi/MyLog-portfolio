import { useCallback, useEffect, useState } from 'react'
import { portfolioFetch } from '../portfolio/network.js'

function GitHubActivity({ github, repository, busy, onAction, signedIn }) {
  const { configured, link, events } = github
  const [selectedRepository, setSelectedRepository] = useState('')
  const target = selectedRepository.trim() || repository?.replace(/^github\.com\//i, '') || ''
  const [choice, setChoice] = useState('')
  const authorization = github.authorization || { configured: false, authorized: false, repositories: [] }
  const selected = authorization.repositories.find(repo => `${repo.installationId}:${repo.repositoryId}` === choice)
  return (
    <>
      <h4>GitHub activity</h4>
      {!configured && <p>GitHub connection setup is awaiting service configuration.</p>}
      <p>Approve read access to the repositories you select so MyLog can record commits, pull requests and checks.</p>
      {link ? (
        <>
          <p>{link.repository} · {link.last_delivery ? `Last event received ${new Date(link.last_delivery).toLocaleString()}`
            : link.verified ? 'Access verified. Waiting for the first event.' : 'Waiting for the first signed event'}</p>
          <button className="btn btn-secondary" disabled={busy} onClick={() => onAction('disconnect-github')}>Disconnect GitHub</button>
        </>
      ) : signedIn ? (
        <div className="prototype-form">
          {!authorization.configured ? <p>GitHub authorization is awaiting service configuration.</p> : <>
            {github.installUrl && <a href={github.installUrl} target="_blank" rel="noreferrer">Install MyLog on selected repositories</a>}
            <button type="button" className="btn btn-secondary" disabled={busy}
              onClick={() => onAction('authorize-github')}>{authorization.authorized ? 'Refresh GitHub access' : 'Authorize GitHub access'}</button>
            {authorization.authorized && (authorization.repositories.length > 0 ? <>
              <label>Authorized repository<select value={selected ? choice : ''} onChange={event => setChoice(event.target.value)}>
                <option value="">Choose a repository</option>
                {authorization.repositories.map(repo => <option key={`${repo.installationId}:${repo.repositoryId}`}
                  value={`${repo.installationId}:${repo.repositoryId}`}>{repo.repository.replace('github.com/', '')}</option>)}
              </select></label>
              <button type="button" className="btn btn-primary" disabled={busy || !selected}
                onClick={() => onAction('confirm-github', { repositoryId: selected.repositoryId,
                  installationId: selected.installationId })}>Connect selected repository</button>
            </> : <p>Install the MyLog App on a repository, then refresh GitHub access to choose it.</p>)}
          </>}
        </div>
      ) : configured && (
        <div className="prototype-form">
          {github.installUrl && <a href={github.installUrl} target="_blank" rel="noreferrer">Review access on GitHub</a>}
          <label>Selected repository (owner/name)<input value={target} placeholder="owner/repository"
            onChange={event => setSelectedRepository(event.target.value)} /></label>
          <button className="btn btn-secondary" disabled={busy || !/^[\w.-]+\/[\w.-]+$/.test(target)}
            onClick={() => onAction('connect-github', { repository: `github.com/${target}` })}>Link selected repository</button>
        </div>
      )}
      {configured && !link && !signedIn && <p>Select the same repository during GitHub authorization. MyLog confirms the link when its first signed event arrives.</p>}
      {events.length === 0 && <p>No GitHub events received yet.</p>}
      {events.map(({ id, kind, repository: eventRepo, received_at, detail, local_match }) => {
        const label = kind === 'github_push' ? `${detail.deleted ? 'Deleted' : 'Pushed'} ${detail.ref}`
          : kind === 'github_pull_request' ? `PR #${detail.number} ${detail.action} · ${detail.title}`
          : `${detail.name} · ${detail.conclusion.replaceAll('_', ' ')}`
        return (
          <div className="history-entry-content" key={id}>
            <a href={detail.url} target="_blank" rel="noreferrer">{label}</a>
            <p>{eventRepo} · {new Date(received_at).toLocaleString()}{detail.commit && ` · ${detail.commit.slice(0, 12)}`}
              {Boolean(local_match) && ' · Matches a local Git snapshot'}</p>
          </div>
        )
      })}
    </>
  )
}

export default function WorkspaceConnection({ projectId, serverHealth, signedIn = false }) {
  const [ownerKey, setOwnerKey] = useState('')
  const [status, setStatus] = useState(null)
  const [pairing, setPairing] = useState(null)
  const [codexToken, setCodexToken] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [checkedAt, setCheckedAt] = useState(null)
  const unlocked = status !== null

  const request = useCallback(async (path = '', method = 'GET', signal, body) => {
    const response = await portfolioFetch(`/api/projects/${encodeURIComponent(projectId)}/workspace${path}`, {
      method,
      cache: 'no-store',
      headers: { ...(signedIn ? {} : { Authorization: `Bearer ${ownerKey.trim()}` }), ...(body && { 'Content-Type': 'application/json' }) },
      ...(body && { body: JSON.stringify(body) }),
      signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(10000)]) : AbortSignal.timeout(10000),
    })
    if (response.status === 204) return null
    const result = await response.json().catch(() => null)
    if (!response.ok || !result) throw new Error(result?.error || 'Workspace connection is unavailable.')
    return result
  }, [projectId, ownerKey, signedIn])

  useEffect(() => {
    if (!signedIn) return
    run('refresh')
  }, [projectId, signedIn])

  useEffect(() => {
    if (!unlocked || busy) return
    const controller = new AbortController()
    const timer = setInterval(async () => {
      try {
        const current = await request('', 'GET', controller.signal)
        if (controller.signal.aborted) return
        setStatus(current)
        if (current.connection) setPairing(null)
      } catch {
        // Keep the most recent activity visible during an interruption.
      } finally {
        if (!controller.signal.aborted) setCheckedAt(Date.now())
      }
    }, 15_000)
    return () => {
      clearInterval(timer)
      controller.abort()
    }
  }, [unlocked, busy, request])

  async function run(action, body) {
    setBusy(true)
    setError('')
    try {
      if (action === 'pair') {
        setPairing(await request('/pairing', 'POST'))
      } else {
        if (action === 'disconnect') {
          await request('', 'DELETE')
          setPairing(null)
          setStatus(previous => ({ ...previous, connection: null }))
        }
        if (action === 'connect-github') await request('/github', 'POST', undefined, body)
        if (action === 'authorize-github') {
          const result = await request('/github/authorization/start', 'POST')
          window.location.assign(result.url)
          return
        }
        if (action === 'confirm-github') await request('/github/authorization/confirm', 'POST', undefined, body)
        if (action === 'disconnect-github') await request('/github', 'DELETE')
        if (action === 'connect-codex') setCodexToken((await request('/codex', 'POST')).token)
        if (action === 'disconnect-codex') {
          await request('/codex', 'DELETE')
          setCodexToken('')
        }
        const current = await request()
        if (current.connection) setPairing(null)
        setStatus(current)
        setCheckedAt(Date.now())
      }
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  const connection = status?.connection
  const recentlySeen = connection?.last_seen && checkedAt - Date.parse(connection.last_seen) < 60_000
  return (
    <section id="workspace-connection" className="prototype-panel" aria-busy={busy}>
      <h3>Workspace connection</h3>
      <p>API: {!serverHealth.ready ? 'Checking connection…' : serverHealth.connected ? 'Reachable' : 'Unavailable'}</p>
      <p>AI organizer: {serverHealth.hasApiKey ? 'Configured' : 'Setup needed'}</p>
      {error && <p role="alert">{error}</p>}
      {!status && !signedIn ? (
        <form onSubmit={event => { event.preventDefault(); run('refresh') }}>
          <label htmlFor="workspace-owner-key">Workspace owner key</label>
          <input id="workspace-owner-key" className="record-input" type="password" value={ownerKey}
            onChange={event => setOwnerKey(event.target.value)} autoComplete="off" required />
          <button className="btn btn-secondary" disabled={busy}>Manage workspace connection</button>
        </form>
      ) : status ? (
        <>
          <p aria-live="polite">{connection
            ? `Paired with ${connection.repository}. ${recentlySeen ? 'Connector seen recently.' : 'Connector inactive or unreachable.'} Last snapshot: ${connection.last_sync ? new Date(connection.last_sync).toLocaleString() : 'Waiting for first snapshot'}.`
            : pairing ? 'Waiting for checkout to pair.' : 'No checkout is paired.'}</p>
          <div className="prototype-inline-actions">
            {!connection && <button className="btn btn-secondary" disabled={busy} onClick={() => run('pair')}>
              {pairing ? 'Generate new pairing code' : 'Connect workspace'}
            </button>}
            {(connection || pairing) && <button className="btn btn-secondary" disabled={busy} onClick={() => run('disconnect')}>
              {connection ? 'Disconnect workspace' : 'Cancel pairing'}
            </button>}
            <button className="btn btn-secondary" disabled={busy} onClick={() => run('refresh')}>Refresh activity</button>
          </div>
          {pairing && (
            <>
              <p>From the checkout you want to pair, run this command. Use the full path to the MyLog script if you are pairing another repository.</p>
              <code>node "path-to-MyLog/scripts/mylog.mjs" connect {pairing.code} {window.location.origin}</code>
              <p>Code expires at {new Date(pairing.expiresAt).toLocaleTimeString()}.</p>
            </>
          )}
          {connection && <p>To sync continuously, run <code>node "path-to-MyLog/scripts/mylog.mjs" watch</code> from the paired checkout.</p>}
          <h4>Local Git activity</h4>
          {status.events.length === 0 && <p>No Git snapshots received yet.</p>}
          {status.events.map(({ id, connection_id, repository, snapshot }) => (
            <details key={`${connection_id}:${id}`}>
              <summary>{repository} · {snapshot.branch || 'Detached HEAD'} · {snapshot.commit?.slice(0, 12) || 'No commits'} · {new Date(snapshot.observedAt).toLocaleString()}</summary>
              <p>{snapshot.changedFiles.length} changed paths reported.</p>
              <ul>{snapshot.changedFiles.map((file, index) => <li key={index}><code>{file}</code></li>)}</ul>
            </details>
          ))}
          {status.github && <GitHubActivity github={status.github} repository={connection?.repository} busy={busy} onAction={run} signedIn={signedIn} />}
          {status.codex && <>
            <h4>Codex</h4>
            <p>{status.codex.credential ? `Token issued for ${status.codex.credential.repository}.` : 'No Codex token issued.'}</p>
            <div className="prototype-inline-actions">
              <button className="btn btn-secondary" disabled={busy || !connection} onClick={() => run('connect-codex')}>
                {status.codex.credential ? 'Replace Codex token' : 'Connect Codex'}
              </button>
              {status.codex.credential && <button className="btn btn-secondary" disabled={busy} onClick={() => run('disconnect-codex')}>Revoke Codex token</button>}
            </div>
            {codexToken && <>
              <label htmlFor="codex-token">Copy this token into your local MYLOG_CODEX_TOKEN environment variable. It is shown here once.</label>
              <input id="codex-token" className="record-input" readOnly value={codexToken} onFocus={event => event.target.select()} />
              <button className="btn btn-secondary" onClick={() => setCodexToken('')}>Hide token</button>
              <p>Set MYLOG_CODEX_URL to <code>{window.location.origin}</code>. Configure Codex to run <code>node "path-to-MyLog/scripts/mylog-codex.mjs" mcp</code> with both variables.</p>
            </>}
            <h4>Codex reports</h4>
            {status.codex.reports.length === 0 && <p>No Codex reports received yet.</p>}
            {status.codex.reports.map(({ id, report, received_at }) => (
              <div className="history-entry-content" key={id}>
                <p><strong>Codex report · {report.kind.replaceAll('_', ' ')}</strong> · {new Date(received_at).toLocaleString()}</p>
                <p>{report.summary}</p>
                {report.taskId && <p>Task <code>{report.taskId}</code></p>}
                {report.commit && <p>Reported commit <code>{report.commit.slice(0, 12)}</code></p>}
              </div>
            ))}
          </>}
        </>
      ) : <button className="btn btn-secondary" disabled={busy} onClick={() => run('refresh')}>Retry connections</button>}
    </section>
  )
}
