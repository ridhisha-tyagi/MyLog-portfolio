import { pendingReviews } from '../prototype/reviews'
import { completenessGuidance, sessionDeltaDigest } from '../prototype/readiness'
import { canSavePlanningFields } from '../utils/planningCapabilities'
import { briefDraft, useDraftGuard } from '../utils/draftGuard'
import { useState } from 'react'
import { projectTasks, taskReadiness, isOverdue, SAMPLE_DATE, WORK_STATES } from '../prototype/workspace'
import { documentFreshness } from '../prototype/documents'

const priorityOrder = { high: 0, normal: 1, low: 2 }

function ScheduledWork({ tasks, onOpenTask }) {
  const today = new Intl.DateTimeFormat('sv-SE', {
    year: 'numeric', month: '2-digit', day: '2-digit',
  }).format()
  const scheduled = tasks.filter(task => task.due_date).sort((a, b) =>
    a.due_date.localeCompare(b.due_date) ||
    (priorityOrder[a.priority] ?? 1) - (priorityOrder[b.priority] ?? 1))
  return (
    <article className="prototype-panel">
      <h3>Upcoming and overdue work</h3>
      {scheduled.length ? <ul className="prototype-work-list">{scheduled.map(task => (
        <li key={task.id}>
          <button type="button" onClick={() => onOpenTask(task.id)}>{task.title}</button>
          <span><time dateTime={task.due_date}>{task.due_date}</time> · {task.due_date < today ? 'Overdue' : task.due_date === today ? 'Due today' : 'Upcoming'} · {task.priority || 'normal'} priority</span>
        </li>
      ))}</ul> : <p>No open tasks have a due date.</p>}
    </article>
  )
}

export default function ProjectOverview({ project, onSave, onOpenTask, onNavigate }) {
  const [editing, setEditing] = useState(false)
  const sample = project.isPrototype === true
  const extendedBrief = sample || canSavePlanningFields(project, 'extendedBrief')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const tasks = projectTasks(project)
  const pending = tasks.filter(task => sample ? task.work_status !== 'accepted_done' : !task.completed)
  const staleDocuments = (project.documents || []).filter(document => documentFreshness(project, document).startsWith('Review needed'))
  const next = pending.find(task => taskReadiness(task, tasks).length === 0) || pending[0]
  const reviewCount = pendingReviews(project).length
  const githubConnected = Boolean(project.integrations?.github?.authorized)
  const codexConnected = Boolean(project.integrations?.codex?.connected)
  const guidanceItems = sample ? completenessGuidance(project) : []
  const missingIssues = guidanceItems.flatMap(group => group.issues.map(issue => ({ target: group.target, issue })))
  const deltaDigest = sample ? sessionDeltaDigest(project) : null
  const [draft, setDraft] = useState({})
  useDraftGuard(editing && JSON.stringify(draft) !== JSON.stringify(briefDraft(project)), () => setEditing(false))
  function editBrief() { setDraft(briefDraft(project)); setEditing(true); setNotice(''); setError('') }
  async function submit(event) {
    event.preventDefault()
    if (saving) return
    setSaving(true)
    setError('')
    try {
      const changes = { description: draft.description.trim() }
      if (extendedBrief) {
        for (const field of ['client', 'phase', 'problem', 'target_user', 'outcome']) changes[field] = draft[field].trim()
        changes.open_questions = draft.open_questions.split('\n').map(question => question.trim()).filter(Boolean)
      }
      await onSave(changes)
      setEditing(false); setNotice('Project brief saved.')
    } catch (error) { setError(error.message) } finally { setSaving(false) }
  }
  return <section className="prototype-overview" aria-label="Project overview">
    <div className="prototype-section-head"><div><span className="spec-tag">YOUR WORKING PICTURE</span><h2>{project.name}</h2>{sample && <p>{project.client || 'Personal project'} · {project.phase || 'Phase not set'}</p>}</div><button className="btn btn-secondary" onClick={editBrief} disabled={editing}>Edit project brief</button></div>
    <div className="prototype-metrics">
      <div><strong>{pending.length}</strong><span>Outstanding tasks</span></div>
      {sample && <div><strong>{tasks.filter(isOverdue).length}</strong><span>Overdue in sample</span></div>}
      <div><strong>{project.blockers.length}</strong><span>Recorded blockers</span></div>
      {sample && <div><strong>{project.open_questions.length}</strong><span>Open questions</span></div>}
    </div>
    {sample && <><p className="prototype-clock">Sample date: {SAMPLE_DATE} · GitHub (simulated read-only): {githubConnected ? project.repository?.name || project.integrations.github.repository : 'Not connected'} · Codex (simulated): {codexConnected ? 'Paired' : 'Not paired'}.</p>
    {deltaDigest && (
      <div className="prototype-panel prototype-note">
        <strong>Since your last coding session</strong>
        <p>
          {deltaDigest.latestSession
            ? `Last session: "${deltaDigest.latestSession.objective}" (${deltaDigest.latestSession.status || 'recorded'}).`
            : 'No coding session logged yet.'}
          {' '}
          {deltaDigest.newCommits.length} commit(s) · {deltaDigest.failedTests.length} current-commit test failure(s) · {deltaDigest.unacceptedClaims.length} unaccepted completion claim(s) · {deltaDigest.openBugs.length} open bug(s).
        </p>
        {deltaDigest.latestSession?.remaining_work && (
          <p><strong>Remaining from last session:</strong> {deltaDigest.latestSession.remaining_work}</p>
        )}
        <div className="prototype-inline-actions">
          <button type="button" className="btn btn-secondary" onClick={() => onNavigate('activity', 'sample-evidence-blockers')}>Inspect claims vs. tests</button>
          <button type="button" className="btn btn-secondary" onClick={() => onNavigate('knowledge', 'project-context-exports')}>Resume with handoff</button>
        </div>
      </div>
    )}
    <div className="prototype-panel prototype-note">
      <strong>MyLog workflow loop · Plan → Build → Observe → Review → Resume</strong>
      <p>1. Define what you are building and what is missing · 2. Connect read-only GitHub &amp; Codex sources · 3. Inspect commits vs. test evidence · 4. Approve proposals in Review · 5. Export task or project context.</p>
      <div className="prototype-inline-actions">
        <button type="button" className="btn btn-secondary" onClick={() => onNavigate('knowledge', 'knowledge-definition')}>1. Definition &amp; scope</button>
        <button type="button" className="btn btn-secondary" onClick={() => onNavigate('activity', 'sample-source-connections')}>2–3. Sources &amp; evidence</button>
        <button type="button" className="btn btn-secondary" onClick={() => onNavigate('review')}>4. Review inbox ({reviewCount})</button>
        <button type="button" className="btn btn-secondary" onClick={() => onNavigate('knowledge', 'project-context-exports')}>5. Context exports</button>
      </div>
    </div>
    <div className="prototype-panel prototype-note"><strong>{reviewCount} pending review(s) · {project.bugs.filter(item => item.status !== 'closed').length} unresolved bug(s)</strong><p>{project.activity.at(-1)?.summary || 'No development activity recorded.'}</p><button className="btn btn-secondary" onClick={() => onNavigate('review')}>Open review inbox →</button></div>
    {!!staleDocuments.length && <div className="prototype-panel prototype-note"><strong>{staleDocuments.length} document(s) need review</strong><p>{staleDocuments.map(document => document.title).join(', ')} — linked records have changed. Approved documents remain unchanged until you review an update.</p><button className="btn btn-secondary" onClick={() => onNavigate('knowledge', 'sample-documents')}>Review documents &amp; proposals →</button></div>}
    <div className="prototype-overview-grid">
      <article className="prototype-panel">
        <div className="prototype-card-heading"><span className="spec-tag">PROJECT BRIEF</span><h3>What are we trying to change?</h3></div>
        <dl className="prototype-definition"><dt>Problem</dt><dd>{project.problem || 'Not defined yet. Add the problem you want to solve.'}</dd><dt>For whom</dt><dd>{project.target_user || 'Intended user not defined.'}</dd><dt>Desired outcome</dt><dd>{project.outcome || 'Outcome not defined.'}</dd></dl>
        <div aria-hidden="true" />
      </article>
      <article className="prototype-panel">
        <div className="prototype-card-heading"><span className="spec-tag">NEXT WORK · OWNER CHOOSES</span><h3>{next ? next.title : 'No outstanding work'}</h3></div>
        <div className="prototype-card-body">{next ? <><p>{taskReadiness(next, tasks).length ? 'Review what is missing before starting. This is an existing task, not an AI-assigned priority.' : 'This task has a description, criteria and no unaccepted direct dependency.'}</p><ul>{taskReadiness(next, tasks).map(reason => <li key={reason}>{reason}</li>)}</ul></> : <p>Create another task from the roadmap when you decide the next goal.</p>}</div>
        <div className="prototype-actions">{next && <button className="btn btn-primary" onClick={() => onOpenTask(next.id)}>Inspect next work →</button>}</div>
      </article>
      <article className="prototype-panel">
        <div className="prototype-card-heading"><span className="spec-tag">UPCOMING &amp; OVERDUE</span><h3>Your dates, kept visible</h3></div>
        <div className="prototype-card-body">{pending.some(task => task.due_date) ? <ul className="prototype-work-list">{[...pending].filter(t => t.due_date).sort((a,b) => a.due_date.localeCompare(b.due_date)).map(task => <li key={task.id}><button onClick={() => onOpenTask(task.id)}>{task.title}</button><span>{task.due_date} · {isOverdue(task) ? 'Overdue' : 'Upcoming'} · {WORK_STATES[task.work_status] || 'Not started'}</span></li>)}</ul> : <p>No due dates set. Scheduling is optional.</p>}</div>
        <div aria-hidden="true" />
      </article>
      <article className="prototype-panel">
        <div className="prototype-card-heading"><span className="spec-tag">QUESTIONS &amp; GUARDRAILS</span><h3>Keep uncertainty explicit</h3></div>
        <div className="prototype-card-body">{project.open_questions.length ? <ul>{project.open_questions.map((q,i) => <li key={i}>{q}</li>)}</ul> : <p>No open questions recorded. This is not proof that every requirement is settled.</p>}<p>Capture an answer when you decide it. MyLog will not invent one.</p></div>
        <div className="prototype-actions"><button className="btn btn-secondary" onClick={() => onNavigate('decisions')}>View decisions</button><button className="btn btn-secondary" onClick={() => onNavigate('monitor')}>Inspect blockers</button></div>
      </article>
    </div>
    <div className="prototype-panel prototype-note">
      <strong>What is missing or unverified ({missingIssues.length})</strong>
      {missingIssues.length ? (
        <ul>
          {missingIssues.slice(0, 6).map((entry, idx) => (
            <li key={`${entry.target}-${idx}`}>{entry.issue}</li>
          ))}
        </ul>
      ) : (
        <p>Core brief, scope, source connection, and verification checks look filled in for this sample.</p>
      )}
      <p>Automatic capture has limits: git commits show code changes, agent reports claim completion, and tests verify only what they cover. Review disagreements before accepting tasks done.</p>
      <div className="prototype-inline-actions">
        {!githubConnected && <button type="button" className="btn btn-primary" onClick={() => onNavigate('activity', 'sample-source-connections')}>Connect read-only GitHub →</button>}
        <button type="button" className="btn btn-secondary" onClick={() => onNavigate('plan')}>Open roadmap &amp; checks</button>
      </div>
    </div>
    </>}
    {!sample && <div className="prototype-overview-grid">
      <article className="prototype-panel"><h3>Project brief</h3><p>{project.description || "Add a summary of what this project should achieve."}</p>{project.problem && <p>Problem: {project.problem}</p>}{project.target_user && <p>Intended user: {project.target_user}</p>}{project.outcome && <p>Desired outcome: {project.outcome}</p>}</article>
      <article className="prototype-panel"><h3>Outstanding work</h3>{pending.length ? <ul className="prototype-work-list">{pending.slice(0, 5).map(task => <li key={task.id}><button type="button" onClick={() => onOpenTask(task.id)}>{task.title}</button></li>)}</ul> : <p>No outstanding tasks.</p>}<button className="btn btn-secondary" onClick={() => onNavigate("plan")}>Open plan</button></article>
      <article className="prototype-panel"><h3>Blockers</h3>{project.blockers.length ? <ul>{project.blockers.map(blocker => <li key={blocker.id}>{blocker.description}</li>)}</ul> : <p>No blockers recorded.</p>}<button className="btn btn-secondary" onClick={() => onNavigate("activity")}>Manage blockers</button></article>
      <ScheduledWork tasks={pending} onOpenTask={onOpenTask} />
    </div>}
    {editing && <form className="prototype-panel prototype-form" onSubmit={submit} aria-label="Edit project brief"><h3>Edit project brief</h3>{extendedBrief && <><p>Write what you know. Leave uncertain fields blank and record the question below.</p>
      <div className="prototype-form-grid">{[['description','Project summary'],['client','Client / group (blank for personal)'],['phase','Current phase'],['problem','What problem are you solving?'],['target_user','Who is this for?'],['outcome','What outcome would make it useful?']].map(([key,label]) => <label key={key}>{label}<input autoFocus={key === 'description'} readOnly={saving} value={draft[key]} onChange={e => setDraft({ ...draft, [key]: e.target.value })}/></label>)}</div>
      <label>Open questions — one per line<textarea rows={3} readOnly={saving} value={draft.open_questions} onChange={e => setDraft({ ...draft, open_questions:e.target.value })}/></label></>}
      {!extendedBrief && <label>Project summary<textarea autoFocus rows={4} value={draft.description} readOnly={saving} onChange={e => setDraft({ ...draft, description: e.target.value })}/></label>}
      {error && <p role="alert">{error}</p>}
      <div className="prototype-actions"><button className="btn btn-primary" type="submit" disabled={saving}>{saving ? "Saving…" : "Save project brief"}</button><button className="btn btn-secondary" type="button" disabled={saving} onClick={() => setEditing(false)}>Cancel brief edit</button></div>
    </form>}
    <p role="status">{notice}</p>
  </section>
}
