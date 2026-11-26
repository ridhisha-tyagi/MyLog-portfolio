import { useEffect, useState } from 'react'
import GuardedForm from './GuardedForm'
import { projectTasks } from '../prototype/workspace'

const fieldValues = form => Object.fromEntries(new FormData(form))
const states = {
  not_assessed: 'Not assessed', planned: 'Planned', implemented: 'Implemented',
  verified: 'Verified by owner', not_applicable: 'Not applicable',
}

export default function ProjectFollowup({ project, request, signedIn, onOpenTask, onNavigate, onTaskApproved }) {
  const [key, setKey] = useState('')
  const [accessKey, setAccessKey] = useState('')
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const tasks = projectTasks(project)
  const base = `/api/projects/${encodeURIComponent(project.id)}/workspace/followup`
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone

  async function load(path = '', method = 'GET', body, signal) {
    const response = await (signedIn ? request : fetch)(base + path, {
      method, cache: 'no-store',
      signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(10_000)]) : AbortSignal.timeout(10_000),
      headers: { ...(signedIn ? {} : { Authorization: `Bearer ${accessKey}` }), ...(body && { 'Content-Type': 'application/json' }) },
      ...(body && { body: JSON.stringify(body) }),
    })
    const result = await response.json().catch(() => null)
    if (!response.ok || !result) throw new Error(result?.error || 'Could not load or save follow-up records.')
    return result
  }

  useEffect(() => {
    if ((!signedIn && !accessKey) || busy) return
    const controller = new AbortController()
    async function refresh() {
      try {
        const result = await load('', 'GET', undefined, controller.signal)
        if (!controller.signal.aborted) setData(result)
      } catch (err) {
        if (!controller.signal.aborted) setError(err.message)
      }
    }
    refresh()
    const timer = setInterval(refresh, 30_000)
    return () => { controller.abort(); clearInterval(timer) }
  }, [base, signedIn, accessKey, attempt, request, busy])

  async function save(path, method, body) {
    if (busy) return false
    setBusy(true)
    setError('')
    try {
      const result = await load(path, method, body)
      if (path.endsWith('/approve') && result.taskId) onTaskApproved()
      return true
    } catch (err) {
      setError(err.message)
      return false
    } finally { setBusy(false) }
  }

  function submitForm(event, path) {
    const form = event.currentTarget
    return save(path, 'POST', fieldValues(form)).then(saved => {
      if (saved) form.reset()
      return saved
    })
  }

  const withoutCriteria = tasks.filter(task => !task.acceptance_criteria?.length)
  const checklist = [
    { id: 'scope', title: 'Project scope', tab: 'knowledge', detail: project.inScope?.length
      ? `${project.inScope.length} saved scope items. Check that they cover the intended outcome.` : 'Add scope in Knowledge.' },
    { id: 'tasks', title: 'Task acceptance criteria', tab: 'plan',
      detail: tasks.length ? `${withoutCriteria.length} of ${tasks.length} tasks have no acceptance criteria.` : 'Add a task in Plan.' },
    { id: 'verification', title: 'Verification evidence', tab: 'activity',
      detail: data?.checkCount ? `${data.checkCount} GitHub results recorded. Review their outcomes and linked commits.`
        : 'No GitHub check results recorded.' },
  ]

  return <section className="prototype-panel prototype-followup" aria-label="Project follow-up" aria-busy={busy}>
    <h2>Project follow-up</h2>
    {error && <p role="alert">{error}</p>}
    {!signedIn && !data && <form className="prototype-form" onSubmit={event => {
      event.preventDefault()
      setError('')
      setAccessKey(key.trim())
      setAttempt(value => value + 1)
    }}>
      <label>Workspace owner key<input type="password" autoComplete="off" required value={key} onChange={event => setKey(event.target.value)} /></label>
      <button className="btn btn-secondary">Load project follow-up</button>
    </form>}
    {signedIn && !data && (error ? <button type="button" className="btn btn-secondary"
      onClick={() => { setError(''); setAttempt(value => value + 1) }}>Retry follow-up</button> : <p role="status">Loading follow-up…</p>)}
    {data && <>
      <h3>Task reminders</h3>
      <p>Due reminders appear here while MyLog is open. This view refreshes every 30 seconds.</p>
      <p role="status">{data.reminders.filter(item => item.status === 'due').length} due</p>
      {tasks.length > 0 ? <GuardedForm className="prototype-form" onSubmit={event => submitForm(event, '/reminders')}>
        <label>Reminder title<input name="title" maxLength={200} required /></label>
        <label>Task<select name="taskId" required>{tasks.map(task => <option key={task.id} value={task.id}>{task.title}</option>)}</select></label>
        <div className="prototype-form-grid">
          <label>Date<input name="date" type="date" required /></label>
          <label>Time<input name="time" type="time" required /></label>
          <label>Time zone<input name="timezone" defaultValue={timezone} required /></label>
        </div>
        <button className="btn btn-primary" disabled={busy}>Schedule reminder</button>
      </GuardedForm> : <p>Add a task before scheduling a reminder.</p>}
      {data.reminders.map(item => <article className="prototype-record" key={item.id}>
        <h4>{item.title} · {item.status}</h4>
        <p>{new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short', timeZone: item.timezone }).format(item.due_at)} · {item.timezone}</p>
        {tasks.some(task => task.id === item.task_id) && <button type="button" className="btn btn-secondary" onClick={() => onOpenTask(item.task_id)}>Open task</button>}
        {item.status === 'due' && <div className="prototype-inline-actions">
          <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => save(`/reminders/${item.id}/snooze`, 'POST')}>Snooze 15 minutes</button>
          <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => save(`/reminders/${item.id}/dismiss`, 'POST')}>Dismiss reminder</button>
        </div>}
        {['scheduled', 'snoozed', 'due'].includes(item.status) && <button type="button" className="btn btn-secondary" disabled={busy}
          onClick={() => save(`/reminders/${item.id}/cancel`, 'POST')}>Cancel reminder</button>}
      </article>)}

      <h3>Feedback and follow-up tasks</h3>
      <GuardedForm className="prototype-form" onSubmit={event => submitForm(event, '/feedback')}>
        <label>Feedback title<input name="title" maxLength={200} required /></label>
        <label>Requested outcome<textarea name="description" rows={3} maxLength={4000} /></label>
        <button className="btn btn-secondary" disabled={busy}>Save feedback for review</button>
      </GuardedForm>
      {data.feedback.map(item => <article className="prototype-record" key={item.id}>
        <h4>{item.title} · {item.status}</h4><p>{item.description}</p>
        {item.status === 'pending' && <div className="prototype-inline-actions">
          <button type="button" className="btn btn-primary" disabled={busy} onClick={() => save(`/feedback/${item.id}/approve`, 'POST')}>Approve as task</button>
          <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => save(`/feedback/${item.id}/reject`, 'POST')}>Reject</button>
        </div>}
        {item.task_id && <button type="button" className="btn btn-secondary" onClick={() => onOpenTask(item.task_id)}>Open approved task</button>}
      </article>)}

      <h3>Completeness checklist</h3>
      {checklist.map(item => {
        const saved = data.checklist.find(record => record.item === item.id)
        return <GuardedForm key={`${item.id}:${saved?.status}:${saved?.reason}`} className="prototype-form prototype-record"
          onSubmit={event => save(`/checklist/${item.id}`, 'PATCH', fieldValues(event.currentTarget))}>
          <h4>{item.title}</h4><p>{item.detail}</p>
          <button type="button" className="btn btn-secondary" onClick={() => onNavigate(item.tab)}>Inspect supporting records</button>
          <label>Review state<select name="status" defaultValue={saved?.status || 'not_assessed'}>
            {Object.entries(states).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select></label>
          <label>Review note or evidence reference<input name="reason" maxLength={4000} defaultValue={saved?.reason || ''} /></label>
          <button className="btn btn-secondary" disabled={busy}>Save checklist item</button>
        </GuardedForm>
      })}
    </>}
  </section>
}
