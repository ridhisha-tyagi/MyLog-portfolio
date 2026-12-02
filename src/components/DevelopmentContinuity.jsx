import { useDraftGuard } from '../utils/draftGuard'
import { useState } from 'react'
import { projectTasks } from '../prototype/workspace'
import { taskEvidence, recentActivity, sessionSummary, SOURCE_LABELS } from '../prototype/continuity'
import { TaskContext } from './ArtifactsTab'

export function SampleSourceConnections({ project, onChange }) {
  const github = project.integrations?.github || {
    authorized: false,
    account: 'demo-builder',
    repository: '',
    available_repositories: ['demo-builder/pocket-ledger'],
    permissions: ['Read repository metadata', 'Read commits & branches', 'Read pull requests & checks'],
    last_synced: null,
  }
  const codex = project.integrations?.codex || {
    connected: false,
    pairing_code: 'MYLOG-SAMPLE-4821',
    paired_checkout: '',
    token_issued: false,
    last_report_at: null,
  }
  const [selectedRepo, setSelectedRepo] = useState(github.repository || github.available_repositories?.[0] || 'demo-builder/pilot-app')
  const [customRepo, setCustomRepo] = useState('')
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')

  async function runSource(path, body, msg) {
    setBusy(true); setError(''); setNotice('')
    try {
      await onChange(path, 'POST', body)
      setNotice(msg)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <section id="sample-source-connections" className="prototype-panel prototype-followup" aria-label="Connected sources (simulated read-only)">
      <div>
        <span className="spec-tag">STEP 2 · CONNECT SOURCES (SIMULATED READ-ONLY)</span>
        <h3>Permissions &amp; connected development tools</h3>
      </div>
      <p>MyLog stores notes, decisions, and context internally. It requests read-only repository visibility and never edits your connected project’s files.</p>

      <div className="prototype-overview-grid">
        <article className="prototype-record">
          <h4>GitHub Repository · {github.authorized ? 'Authorized (read-only)' : 'Not connected'}</h4>
          <p><strong>Account:</strong> {github.account || 'demo-builder'}{github.authorized && github.repository ? ` · Repo: ${github.repository}` : ''}</p>
          <div>
            <strong>Permission scope:</strong>
            <ul>
              {(github.permissions || []).map(perm => <li key={perm}>{perm}</li>)}
              <li>Write access to repository files: <strong>Not requested (never allowed)</strong></li>
            </ul>
          </div>
          {!github.authorized ? (
            <div className="prototype-form">
              <label>
                Select repository
                <select value={selectedRepo} onChange={e => setSelectedRepo(e.target.value)} disabled={busy}>
                  {(github.available_repositories || []).map(repo => <option key={repo} value={repo}>{repo}</option>)}
                </select>
              </label>
              <label>
                Or enter repository (owner/repo)
                <input placeholder="e.g. demo-builder/my-app" value={customRepo} onChange={e => setCustomRepo(e.target.value)} disabled={busy} />
              </label>
              <button
                type="button"
                className="btn btn-primary"
                disabled={busy}
                onClick={() => runSource('/sources/github/authorize', { repository: customRepo.trim() || selectedRepo }, `Read-only GitHub access authorized for ${customRepo.trim() || selectedRepo}.`)}
              >
                Authorize read-only GitHub access
              </button>
            </div>
          ) : (
            <div className="prototype-inline-actions">
              <button
                type="button"
                className="btn btn-secondary"
                disabled={busy}
                onClick={() => runSource('/sources/github/disconnect', {}, 'Disconnected GitHub repository access.')}
              >
                Disconnect GitHub
              </button>
            </div>
          )}
        </article>

        <article className="prototype-record">
          <h4>Codex Agent Integration · {codex.connected ? 'Paired' : 'Not paired'}</h4>
          <p>Codex reports implementation sessions and claims, which MyLog keeps separate from commit facts and test verification.</p>
          <p>Pairing token: <code>{codex.pairing_code || 'MYLOG-SAMPLE-4821'}</code> · Status: {codex.connected ? `Connected (${codex.paired_checkout || project.name})` : 'Awaiting pairing'}</p>
          <div className="prototype-inline-actions">
            {!codex.connected ? (
              <button
                type="button"
                className="btn btn-primary"
                disabled={busy}
                onClick={() => runSource('/sources/codex/connect', {}, 'Codex CLI/MCP integration paired in this sample.')}
              >
                Pair Codex tool (simulated)
              </button>
            ) : (
              <button
                type="button"
                className="btn btn-secondary"
                disabled={busy}
                onClick={() => runSource('/sources/codex/disconnect', {}, 'Disconnected Codex integration.')}
              >
                Disconnect Codex
              </button>
            )}
          </div>
        </article>
      </div>

      {notice && <p role="status">{notice}</p>}
      {error && <p role="alert">{error}</p>}
    </section>
  )
}

export function SimulateActivityPanel({ project, onChange, onNavigate, taskId }) {
  const tasks = projectTasks(project)
  const [selectedTaskId, setSelectedTaskId] = useState(taskId || tasks[0]?.id || '')
  const activeTaskId = taskId || (tasks.some(t => t.id === selectedTaskId) ? selectedTaskId : tasks[0]?.id || '')
  const [commitSummary, setCommitSummary] = useState('Implement edge-case handling and row validation')
  const [filesChanged, setFilesChanged] = useState('src/import/preview.js')
  const [agentSummary, setAgentSummary] = useState('Codex updated preview logic and ran local check')
  const [claimComplete, setClaimComplete] = useState(true)
  const [testStatus, setTestStatus] = useState('failed')
  const [testSummary, setTestSummary] = useState('')
  const [proposeUpdate, setProposeUpdate] = useState(true)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')

  if (!tasks.length) return null

  async function submit(event) {
    event.preventDefault()
    if (!activeTaskId || busy) return
    setBusy(true); setError(''); setNotice('')
    try {
      await onChange('/story/simulate', 'POST', {
        task_id: activeTaskId,
        commit_summary: commitSummary,
        files_changed: filesChanged,
        agent_summary: agentSummary,
        claim_complete: claimComplete,
        test_status: testStatus,
        test_summary: testSummary,
        propose_update: proposeUpdate,
      })
      setNotice(proposeUpdate
        ? 'Simulated commit, Codex session, and evidence recorded—and an update proposal was drafted in Review.'
        : 'Simulated commit, Codex session, and evidence recorded in the timeline.')
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <details className="prototype-panel prototype-followup">
      <summary>Simulate a Codex session, GitHub commit &amp; test outcome</summary>
      <form className="prototype-form" onSubmit={submit}>
        <p>Test how MyLog separates an agent’s completion claim, a GitHub commit, and test verification—and flags disagreements when they conflict.</p>
        {!taskId && (
          <label>
            Target task
            <select value={activeTaskId} onChange={e => setSelectedTaskId(e.target.value)}>
              {tasks.map(t => <option key={t.id} value={t.id}>{t.title}</option>)}
            </select>
          </label>
        )}
        <div className="prototype-form-grid">
          <label>
            Git commit summary
            <input required value={commitSummary} onChange={e => setCommitSummary(e.target.value)} />
          </label>
          <label>
            Files changed (comma-separated)
            <input value={filesChanged} onChange={e => setFilesChanged(e.target.value)} />
          </label>
        </div>
        <label>
          Codex session note
          <input value={agentSummary} onChange={e => setAgentSummary(e.target.value)} />
        </label>
        <div className="prototype-form-grid">
          <label>
            Test verification result
            <select value={testStatus} onChange={e => setTestStatus(e.target.value)}>
              <option value="failed">Validation failure (creates conflict if claimed done)</option>
              <option value="passed">Checks passed</option>
              <option value="none">No tests run</option>
            </select>
          </label>
          <label>
            Custom test result message (optional)
            <input placeholder="Leave blank for default test log" value={testSummary} onChange={e => setTestSummary(e.target.value)} />
          </label>
        </div>
        <label className="prototype-checkbox-label">
          <input type="checkbox" checked={claimComplete} onChange={e => setClaimComplete(e.target.checked)} />
          Codex reports this task as complete (completion claim)
        </label>
        <label className="prototype-checkbox-label">
          <input type="checkbox" checked={proposeUpdate} onChange={e => setProposeUpdate(e.target.checked)} />
          Queue a reviewable update proposal in Review Inbox
        </label>
        <div className="prototype-inline-actions">
          <button type="submit" className="btn btn-primary" disabled={busy}>
            {busy ? 'Recording…' : 'Simulate commit & session'}
          </button>
          {notice && proposeUpdate && onNavigate && (
            <button type="button" className="btn btn-secondary" onClick={() => onNavigate('review')}>
              Open Review inbox →
            </button>
          )}
        </div>
        {notice && <p role="status">{notice}</p>}
        {error && <p role="alert">{error}</p>}
      </form>
    </details>
  )
}

export function TaskEvidence({ project, taskId }) {
  const evidence = taskEvidence(project, taskId)
  return <section className="prototype-panel prototype-followup" aria-label="Task evidence">
    <div><span className="spec-tag">SIMULATED EVIDENCE · REVIEW REQUIRED</span><h3>{evidence.label}</h3></div>
    <h4>{projectTasks(project).find(task => task.id === taskId)?.title || 'Task removed'}</h4>
    <p>Current sample commit: <code>{project.repository?.head || 'none'}</code>. A completion report is a claim, a commit shows code changed, and a test verifies only what it covers.</p>
    {evidence.conflicts.map(conflict => <p className="prototype-readiness" key={conflict}><strong>Conflict for developer review</strong>{conflict}</p>)}
    {!!evidence.stale.length && <p><strong>Stale evidence:</strong> {evidence.stale.length} result(s) refer to another commit and cannot verify the current sample commit.</p>}
    {evidence.events.filter(event => ['test_result', 'completion_claim', 'commit'].includes(event.kind)).map(event => <article className="prototype-record" key={event.id}><p><strong>{SOURCE_LABELS[event.source]} · simulated</strong> · {event.result || event.kind.replaceAll('_', ' ')}</p><p>{event.summary}</p><p>Commit: <code>{event.commit}</code>{event.kind === 'test_result' && event.commit !== project.repository?.head ? ' · Stale: different commit' : ''}</p><p>Record: {event.id} · Session: {event.session_id || 'None'}</p>{event.files?.length > 0 && <p>Sample files: {event.files.join(', ')}</p>}</article>)}
    {!evidence.events.some(event => event.kind === 'test_result') && <p>No test results recorded for this task. A work-status change cannot create evidence.</p>}
  </section>
}

export default function DevelopmentContinuity({ project, onChange, onOpenTask, onNavigate, taskId }) {
  const [editing, setEditing] = useState(null)
  const [dirty, setDirty] = useState(false)
  const [version, setVersion] = useState(0)
  useDraftGuard(dirty, () => { setDirty(false); setEditing(null); setVersion(value => value + 1) })
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [sourceFilter, setSourceFilter] = useState('all')
  const tasks = projectTasks(project)
  const sessions = project.sessions.filter(session => !taskId || session.task_id === taskId)
  const activity = recentActivity(project, taskId).filter(event => sourceFilter === 'all' || event.source === sourceFilter)
  async function save(event) {
    event.preventDefault(); setError(''); setNotice('')
    const form = event.currentTarget
    try {
      await onChange(editing ? `/sessions/${editing.id}` : '/sessions', editing ? 'PATCH' : 'POST', Object.fromEntries(new FormData(form)))
      setEditing(null); setDirty(false); form.reset(); setNotice('Session saved as a developer record. Task status and evidence are unchanged.')
    } catch (error) { setError(error.message) }
  }
  return <div className="prototype-followup">
    <section className="prototype-panel" aria-label="Development sessions">
      <div><span className="spec-tag">CONTINUITY · SAMPLE WORKSPACE</span><h3>Development sessions</h3></div>
      <p>Record what happened and what remains. Coding-agent sessions and developer records stay source-labelled.</p>
      {!!tasks.length && <details open={Boolean(editing)}><summary>{editing ? 'Edit session record' : 'Record a development session'}</summary><form className="prototype-form" key={`${editing?.id || 'new-session'}-${version}`} onChange={() => setDirty(true)} onSubmit={save}>
        <label>Task<select name="task_id" defaultValue={editing?.task_id || taskId || tasks[0]?.id}>{tasks.map(task => <option key={task.id} value={task.id}>{task.title}</option>)}</select></label>
        {[['objective', 'Session objective'], ['reported_work', 'Work reported'], ['discoveries', 'Discoveries'], ['blockers', 'Session blockers'], ['remaining_work', 'Remaining work / next step']].map(([key, label]) => <label key={key}>{label}<textarea name={key} rows={2} required={key === 'objective'} defaultValue={editing?.[key] || ''}/></label>)}
        <div className="prototype-inline-actions"><button className="btn btn-primary" type="submit">{editing ? 'Save session edits' : 'Save session record'}</button>{editing && <button className="btn btn-secondary" type="button" onClick={() => setEditing(null)}>Cancel editing</button>}</div>
      </form></details>}
      <SimulateActivityPanel project={project} onChange={onChange} onNavigate={onNavigate} taskId={taskId}/>
      {sessions.map(session => {
        const task = tasks.find(task => task.id === session.task_id)
        return <article className="prototype-record" key={session.id} id={`session-${session.id}`}><h4>{session.objective}</h4><p>{session.date} · {SOURCE_LABELS[session.source]} · sample{session.edited_by ? ' · edited by developer' : ''}</p><p>Session: {session.id}</p><pre className="prototype-context-preview">{sessionSummary(session, project)}</pre><div className="prototype-inline-actions">{task ? <button className="btn btn-secondary" onClick={() => onOpenTask(task.id)}>Open task: {task.title}</button> : <span>Linked task removed; session retained.</span>}<button className="btn btn-secondary" onClick={() => setEditing(session)}>Edit session</button></div><p>Relevant decisions: {task?.decision_ids?.map(id => project.decisions.find(decision => decision.id === id)?.title || 'Removed decision').join(', ') || 'None linked'}. Project-wide blockers are listed in the monitor.</p>{onNavigate && <div className="prototype-inline-actions">{task?.decision_ids?.some(id => project.decisions.some(decision => decision.id === id)) && <button className="btn btn-secondary" onClick={() => onNavigate('decisions')}>Review linked decisions →</button>}<button className="btn btn-secondary" onClick={() => onNavigate('monitor')}>Project blockers &amp; activity →</button></div>}</article>
      })}
      {!sessions.length && <p>No sessions recorded for {taskId ? 'this task' : 'this project'} yet.</p>}
      {error && <p role="alert">{error}</p>}{notice && <p role="status">{notice}</p>}
    </section>
    {taskId && <TaskEvidence project={project} taskId={taskId}/>}
    <section className="prototype-panel" aria-label="Development activity timeline"><div><span className="spec-tag">SOURCE-LABELLED ACTIVITY</span><h3>Development timeline</h3></div><p>Sample timestamps use the fixed walkthrough clock, shown in UTC. Git/test entries are simulated external evidence; developer edits and agent explanations remain separate sources.</p>
      <label className="prototype-form">Filter by source<select value={sourceFilter} onChange={event => setSourceFilter(event.target.value)}><option value="all">All sources</option>{Object.entries(SOURCE_LABELS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>
      {activity.map(event => <article className="prototype-record" key={event.id} id={`event-${event.id}`}><p><strong>{SOURCE_LABELS[event.source]} · sample</strong> · {event.date}</p><h4>{event.summary}</h4>{event.commit && <p>Commit: {event.commit}</p>}<p>Record: {event.id}{event.session_id ? ` · Session: ${event.session_id}` : ''}</p>{event.task_id && (tasks.some(task => task.id === event.task_id) ? <button className="btn btn-secondary" onClick={() => onOpenTask(event.task_id)}>Open linked task →</button> : <p>Linked task removed; activity retained.</p>)}</article>)}
      {!activity.length && <p>No recorded activity matches this view.</p>}
    </section>
    <TaskContext currentProject={project} taskId={taskId}/>
  </div>
}
