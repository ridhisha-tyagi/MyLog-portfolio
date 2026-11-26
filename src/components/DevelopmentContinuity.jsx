import { useDraftGuard } from '../utils/draftGuard'
import { useState } from 'react'
import { projectTasks } from '../prototype/workspace'
import { taskEvidence, recentActivity, sessionSummary, SOURCE_LABELS } from '../prototype/continuity'
import { TaskContext } from './ArtifactsTab'

export function TaskEvidence({ project, taskId }) {
  const evidence = taskEvidence(project, taskId)
  return <section className="prototype-panel prototype-followup" aria-label="Task evidence">
    <div><span className="spec-tag">SIMULATED EVIDENCE · REVIEW REQUIRED</span><h3>{evidence.label}</h3></div>
    <h4>{projectTasks(project).find(task => task.id === taskId)?.title || 'Task removed'}</h4>
    <p>Current sample commit: <code>{project.repository.head}</code>. These records illustrate verification; no repository was observed and no tests were executed by MyLog.</p>
    {evidence.conflicts.map(conflict => <p className="prototype-readiness" key={conflict}><strong>Conflict for developer review</strong>{conflict}</p>)}
    {!!evidence.stale.length && <p><strong>Stale evidence:</strong> {evidence.stale.length} result(s) refer to another commit and cannot verify the current sample commit.</p>}
    {evidence.events.filter(event => ['test_result', 'completion_claim', 'commit'].includes(event.kind)).map(event => <article className="prototype-record" key={event.id}><p><strong>{SOURCE_LABELS[event.source]} · simulated</strong> · {event.result || event.kind.replaceAll('_', ' ')}</p><p>{event.summary}</p><p>Commit: <code>{event.commit}</code>{event.kind === 'test_result' && event.commit !== project.repository.head ? ' · Stale: different commit' : ''}</p><p>Record: {event.id} · Session: {event.session_id || 'None'}</p>{event.files && <p>Sample files: {event.files.join(', ')}</p>}</article>)}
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
      <p>Record what happened and what remains. The seeded coding-agent session is a walkthrough example. Your additions and edits are developer records.</p>
      {!!tasks.length && <details open={Boolean(editing)}><summary>{editing ? 'Edit session record' : 'Record a development session'}</summary><form className="prototype-form" key={`${editing?.id || 'new-session'}-${version}`} onChange={() => setDirty(true)} onSubmit={save}>
        <label>Task<select name="task_id" defaultValue={editing?.task_id || taskId || tasks[0]?.id}>{tasks.map(task => <option key={task.id} value={task.id}>{task.title}</option>)}</select></label>
        {[['objective', 'Session objective'], ['reported_work', 'Work reported'], ['discoveries', 'Discoveries'], ['blockers', 'Session blockers'], ['remaining_work', 'Remaining work / next step']].map(([key, label]) => <label key={key}>{label}<textarea name={key} rows={2} required={key === 'objective'} defaultValue={editing?.[key] || ''}/></label>)}
        <div className="prototype-inline-actions"><button className="btn btn-primary" type="submit">{editing ? 'Save session edits' : 'Save session record'}</button>{editing && <button className="btn btn-secondary" type="button" onClick={() => setEditing(null)}>Cancel editing</button>}</div>
      </form></details>}
      {sessions.map(session => {
        const task = tasks.find(task => task.id === session.task_id)
        return <article className="prototype-record" key={session.id} id={`session-${session.id}`}><h4>{session.objective}</h4><p>{session.date} · {SOURCE_LABELS[session.source]} · sample{session.edited_by ? ' · edited by developer' : ''}</p><p>Session: {session.id}</p><pre className="prototype-context-preview">{sessionSummary(session, project)}</pre><div className="prototype-inline-actions">{task ? <button className="btn btn-secondary" onClick={() => onOpenTask(task.id)}>Open task: {task.title}</button> : <span>Linked task removed; session retained.</span>}<button className="btn btn-secondary" onClick={() => setEditing(session)}>Edit session</button></div><p>Relevant decisions: {task?.decision_ids?.map(id => project.decisions.find(decision => decision.id === id)?.title || 'Removed decision').join(', ') || 'None linked'}. Project-wide blockers are listed in the monitor.</p>{onNavigate && <div className="prototype-inline-actions">{task?.decision_ids?.some(id => project.decisions.some(decision => decision.id === id)) && <button className="btn btn-secondary" onClick={() => onNavigate('decisions')}>Review linked decisions →</button>}<button className="btn btn-secondary" onClick={() => onNavigate('monitor')}>Project blockers & activity →</button></div>}</article>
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
