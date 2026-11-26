import GuardedForm from './GuardedForm'
import { useState, useEffect, useId, useRef } from 'react'
import { useDraftGuard } from '../utils/draftGuard'
import { SAMPLE_DATE, projectTasks } from '../prototype/workspace'

function fields(event) { return Object.fromEntries(new FormData(event.currentTarget)) }

export function ReminderPanel({ project, onChange, onOpenTask, taskId, reminderIdFilter }) {
  const reminderId = useId()
  const tasks = projectTasks(project)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  async function run(path, body, success) {
    setError(''); setNotice('')
    try { await onChange(path, 'POST', body); setNotice(success); return true } catch (error) { setError(error.message); return false }
  }
  return <section className="prototype-panel prototype-followup" id={reminderId} aria-label="Task reminders">
    <div><span className="spec-tag">FOLLOW-UP · SIMULATION</span><h3>Task reminders</h3></div>
    <p>Choose a task and a local date, time and IANA timezone. Controls simulate states; no notification is sent and the clock does not advance automatically.</p>
    {!reminderIdFilter && (tasks.length ? <GuardedForm className="prototype-form" onSubmit={async event => { event.preventDefault(); const form = event.currentTarget; if (await run('/reminders', fields(event), 'Sample reminder scheduled. No notification will be sent.')) { form.reset(); return true } return false }}>
      <label>Reminder title<input name="title" required maxLength={200}/></label>
      <label>Task<select name="task_id" defaultValue={taskId || tasks[0]?.id}>{tasks.filter(task => !taskId || task.id === taskId).map(task => <option key={task.id} value={task.id}>{task.title}</option>)}</select></label>
      <div className="prototype-form-grid"><label>Date<input name="date" type="date" required defaultValue={SAMPLE_DATE}/></label><label>Time<input name="time" type="time" required defaultValue="10:00"/></label><label>Timezone<input name="timezone" required defaultValue="Asia/Calcutta" list={`${reminderId}-timezones`}/></label></div>
      <datalist id={`${reminderId}-timezones`}><option value="Asia/Calcutta"/><option value="UTC"/><option value="America/New_York"/><option value="Europe/London"/></datalist>
      <button className="btn btn-primary" type="submit">Schedule sample reminder</button>
    </GuardedForm> : <p>Add a roadmap task before scheduling a reminder.</p>)}
    <div className="prototype-record-list">{project.reminders.filter(reminder => (!taskId || reminder.task_id === taskId) && (!reminderIdFilter || reminder.id === reminderIdFilter)).map(reminder => {
      const task = tasks.find(task => task.id === reminder.task_id)
      return <article className="prototype-record" key={reminder.id}>
        <h4>{reminder.title}</h4><p>{reminder.date} · {reminder.time} · {reminder.timezone} · In-app sample channel</p><p><strong>Simulated state: {reminder.status}</strong></p>
        {reminder.needs_review && <p role="status">Task deadline changed. Review this reminder; its original trigger has been preserved.</p>}
        {reminder.status !== 'cancelled' && <details><summary>Edit / review reminder schedule</summary><GuardedForm className="prototype-form" onSubmit={event => { event.preventDefault(); return run(`/reminders/${reminder.id}/edit`, fields(event), 'Reminder schedule reviewed and saved; no notification sent.') }}><label>Title<input name="title" required defaultValue={reminder.title}/></label><div className="prototype-form-grid"><label>Date<input name="date" type="date" required defaultValue={reminder.date}/></label><label>Time<input name="time" type="time" required defaultValue={reminder.time}/></label><label>Timezone<input name="timezone" required defaultValue={reminder.timezone}/></label></div><button className="btn btn-secondary">Save reviewed schedule</button></GuardedForm></details>}
        {task ? <button className="btn btn-secondary" onClick={() => onOpenTask(task.id)}>Open task: {task.title}</button> : <p>Linked task was removed. Cancel this reminder if it is no longer needed.</p>}
        <div className="prototype-inline-actions">{['scheduled', 'snoozed'].includes(reminder.status) && <button className="btn btn-secondary" onClick={() => run(`/reminders/${reminder.id}/due`, {}, 'Reminder marked due in the simulation.')}>Simulate due</button>}{reminder.status === 'due' && <button className="btn btn-secondary" onClick={() => run(`/reminders/${reminder.id}/fail`, {}, 'Delivery failure simulated; no delivery was attempted.')}>Simulate failure</button>}{reminder.status !== 'cancelled' && <button className="btn btn-secondary" onClick={() => run(`/reminders/${reminder.id}/cancel`, {}, 'Sample reminder cancelled.')}>Cancel reminder</button>}</div>
        {['due', 'failed'].includes(reminder.status) && <GuardedForm className="prototype-form" onSubmit={event => { event.preventDefault(); run(`/reminders/${reminder.id}/snooze`, { ...fields(event), timezone: reminder.timezone }, 'Sample reminder snoozed.') }}><div className="prototype-form-grid"><label>Snooze until date<input name="date" type="date" required defaultValue={reminder.date}/></label><label>Time ({reminder.timezone})<input name="time" type="time" required defaultValue={reminder.time}/></label></div><button className="btn btn-secondary" type="submit">Snooze to later time</button></GuardedForm>}
      </article>
    })}</div>
    {!project.reminders.some(reminder => (!taskId || reminder.task_id === taskId) && (!reminderIdFilter || reminder.id === reminderIdFilter)) && <p>No reminders scheduled yet.</p>}
    {error && <p role="alert">{error}</p>}{notice && <p role="status">{notice}</p>}
  </section>
}

export function ActionReview({ action, onChange, onOpenTask, taskExists }) {
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [dirty, setDirty] = useState(false)
  const [formVersion, setFormVersion] = useState(0)
  useDraftGuard(dirty, () => { setDirty(false); setFormVersion(value => value + 1) })
  async function run(suffix, method, body) {
    setError(''); setNotice('')
    try { await onChange(`/actions/${action.id}${suffix}`, method, body); setDirty(false); setNotice(method === 'PATCH' ? 'Action edits saved. Approval is still required.' : '') } catch (error) { setError(error.message) }
  }
  return <article className="prototype-record"><p>{action.source === 'sample' ? 'Deterministic sample suggestion · no AI extraction' : 'Manually recorded action'} · <strong>{action.status}</strong></p>
    {action.status === 'pending' ? <>
      <form key={formVersion} className="prototype-form" onChange={() => setDirty(true)} onSubmit={event => { event.preventDefault(); run('', 'PATCH', fields(event)) }}><label>Action title<input name="title" required defaultValue={action.title}/></label><label>Action outcome<textarea name="description" rows={2} defaultValue={action.description}/></label><button className="btn btn-secondary" type="submit">Save action edits</button></form>
      <p>Save edits before approving. Approval uses the saved action and adds a task to the first roadmap milestone.</p>
      <div className="prototype-inline-actions"><button className="btn btn-primary" disabled={dirty} onClick={() => run('/approve', 'POST', {})}>Approve saved action</button><button className="btn btn-secondary" onClick={() => run('/reject', 'POST', {})}>Reject action</button></div>
    </> : <><h4>{action.title}</h4><p>{action.description}</p>{action.task_id && (taskExists ? <button className="btn btn-secondary" onClick={() => onOpenTask(action.task_id)}>Open approved task →</button> : <p>The approved task has since been removed.</p>)}</>}
    {error && <p role="alert">{error}</p>}{notice && <p role="status">{notice}</p>}
  </article>
}

export default function MeetingNotes({ project, onChange, onOpenTask, sourceNoteId }) {
  const sample = project.isPrototype === true
  useEffect(() => { if (sourceNoteId) { const note = document.getElementById(`meeting-${sourceNoteId}`); note?.scrollIntoView({ block: 'start' }); note?.focus({ preventScroll: true }) } }, [sourceNoteId])
  const [editing, setEditing] = useState(null)
  const [noteDirty, setNoteDirty] = useState(false)
  const [noteVersion, setNoteVersion] = useState(0)
  useDraftGuard(noteDirty, () => { setNoteDirty(false); setEditing(null); setNoteVersion(value => value + 1) })
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const pending = useRef(false)
  const tasks = projectTasks(project)
  async function run(path, method, body, success) {
    if (pending.current) return false
    pending.current = true
    setError(''); setNotice('')
    try { await onChange(path, method, body); setNotice(success); return true } catch (error) { setError(error.message); return false } finally { pending.current = false }
  }
  return <div className="prototype-followup">
    <section className="prototype-panel" id={sample ? 'sample-meetings' : 'project-meetings'} aria-label="Meeting notes and actions">
      <div><span className="spec-tag">PROJECT KNOWLEDGE</span><h3>Meeting notes & reviewed actions</h3></div>
      <p>{sample ? 'Capture the discussion, then decide what becomes work. Sample suggestions are fixed walkthrough examples.' : 'Save the discussion and open questions, then review any actions before adding them to the plan.'}</p>
      <form className="prototype-form" key={`${editing?.id || 'new-note'}-${noteVersion}`} onChange={() => setNoteDirty(true)} onSubmit={async event => { event.preventDefault(); const form = event.currentTarget; if (await run(editing ? `/notes/${editing.id}` : '/notes', editing ? 'PATCH' : 'POST', fields(event), 'Meeting note saved.')) { setEditing(null); setNoteDirty(false); form.reset() } }}>
        <label>Meeting title<input name="title" required defaultValue={editing?.title || ''}/></label>
        <div className="prototype-form-grid"><label>Meeting date<input name="date" type="date" required defaultValue={editing?.date || (sample ? SAMPLE_DATE : new Intl.DateTimeFormat('sv-SE').format())}/></label><label>Participants<input name="participants" defaultValue={editing?.participants || ''}/></label></div>
        <label>Discussion<textarea name="body" rows={4} defaultValue={editing?.body || ''}/></label><label>Open questions<textarea name="open_questions" rows={2} defaultValue={editing?.open_questions || ''}/></label>
        {!sample && <div className="prototype-form-grid">
          <label>Related task<select name="linked_task_id" defaultValue={editing?.linked_task_id || ''}>
            <option value="">None</option>{tasks.map(task => <option key={task.id} value={task.id}>{task.title}</option>)}
          </select></label>
          <label>Related decision<select name="linked_decision_id" defaultValue={editing?.linked_decision_id || ''}>
            <option value="">None</option>{project.decisions.map(decision => <option key={decision.id} value={decision.id}>{decision.title}</option>)}
          </select></label>
        </div>}
        <div className="prototype-inline-actions"><button className="btn btn-primary" type="submit">{editing ? 'Save note changes' : 'Create meeting note'}</button>{editing && <button className="btn btn-secondary" type="button" onClick={() => setEditing(null)}>Cancel editing</button>}</div>
      </form>
      {!project.notes.length && <p>No meeting notes yet.</p>}
      {project.notes.map(note => <article className="prototype-record" tabIndex={-1} id={`meeting-${note.id}`} key={note.id}>
        <h4>{note.title}</h4><p>{note.date} · {note.participants || 'No participants recorded'}</p><p className="prototype-preserve-lines">{note.body || 'No discussion recorded.'}</p><p className="prototype-preserve-lines"><strong>Open questions:</strong> {note.open_questions || 'None recorded.'}</p>
        {note.linked_task_id && <button type="button" className="btn btn-secondary" onClick={() => onOpenTask(note.linked_task_id)}>
          Open task: {tasks.find(task => task.id === note.linked_task_id)?.title || 'Linked task'}
        </button>}
        {note.linked_decision_id && <p>Decision: {project.decisions.find(decision => decision.id === note.linked_decision_id)?.title}</p>}
        <div className="prototype-inline-actions"><button className="btn btn-secondary" onClick={() => { setEditing(note); document.getElementById(sample ? 'sample-meetings' : 'project-meetings')?.scrollIntoView({ block: 'start' }) }}>Edit note</button>{sample && <button className="btn btn-secondary" disabled={note.sample_actions_created} onClick={() => run(`/notes/${note.id}/sample-actions`, 'POST', {}, 'Two sample suggestions added for review. No tasks created.')}>{note.sample_actions_created ? 'Sample suggestions added' : 'Load two sample action suggestions'}</button>}</div>
        <details><summary>Record an action manually</summary><form className="prototype-form" onSubmit={async event => { event.preventDefault(); const form = event.currentTarget; if (await run('/actions', 'POST', { ...fields(event), note_id: note.id }, 'Manual action added for review.')) form.reset() }}><label>Action title<input name="title" required/></label><label>Action outcome<textarea name="description" rows={2}/></label><button className="btn btn-secondary" type="submit">Add for review</button></form></details>
        <div className="prototype-record-list">{project.actions.filter(action => action.note_id === note.id).map(action => <ActionReview key={action.id} action={action} onChange={onChange} onOpenTask={onOpenTask} taskExists={tasks.some(task => task.id === action.task_id)}/>)}</div>
      </article>)}
      {error && <p role="alert">{error}</p>}{notice && <p role="status">{notice}</p>}
    </section>
    {sample && <ReminderPanel project={project} onChange={onChange} onOpenTask={onOpenTask}/>}
  </div>
}
