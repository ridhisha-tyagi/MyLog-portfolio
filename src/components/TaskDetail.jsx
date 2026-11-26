import { taskDraft, useDraftGuard } from '../utils/draftGuard'
import { useState, useRef, useEffect } from 'react'
import { ReminderPanel } from './MeetingNotes'
import DevelopmentContinuity from './DevelopmentContinuity'
import { TaskSubtasks } from './PrototypeCompletion'
import { taskEvidence } from '../prototype/continuity'
import { WORK_STATES, taskReadiness, isOverdue } from '../prototype/workspace'
import { createsDependencyCycle } from '../prototype/readiness'
import { canSavePlanningFields } from '../utils/planningCapabilities'
import ProjectTaskEvidence from './ProjectTaskEvidence'

export default function TaskDetail({ task, tasks, project, onSave, onClose, onNavigate, onFollowupChange, onOpenTask, evidenceRequest, signedIn }) {
  const sample = project.isPrototype === true
  const extendedTask = sample || canSavePlanningFields(project, 'extendedTask')
  const detailRef = useRef(null)
  useEffect(() => { detailRef.current?.focus({ preventScroll: true }); detailRef.current?.scrollIntoView({ block: 'start', behavior: 'instant' }) }, [])
  const [draft, setDraft] = useState(() => taskDraft(task))
  const baseline = useRef(taskDraft(task))
  const dirty = JSON.stringify(draft) !== JSON.stringify(baseline.current)
  useDraftGuard(dirty, () => { const saved = taskDraft(task); baseline.current = saved; setDraft(saved) })
  useEffect(() => { if (!dirty) { const saved = taskDraft(task); baseline.current = saved; setDraft(saved) } }, [task.revision, task.title, task.completed])
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const readiness = taskReadiness(task, tasks)
  async function submit(event) {
    event.preventDefault()
    if (saving) return
    if (!draft.title.trim()) { setError("Enter a task title."); return }
    if (extendedTask && createsDependencyCycle(tasks, task.id, draft.dependencies)) {
      setError('Choose dependencies that do not lead back to this task.')
      return
    }
    const dueDate = draft.due_date
    setError(''); setSaving(true)
    try {
      const changes = { title: draft.title.trim() }
      if (!sample) changes.completed = ['reported_done', 'accepted_done'].includes(draft.work_status)
      if (extendedTask) Object.assign(changes, {
        description: draft.description.trim(),
        acceptance_criteria: draft.acceptance_criteria.split('\n').map(item => item.trim()).filter(Boolean),
        priority: draft.priority,
        due_date: dueDate,
        work_status: draft.work_status,
        dependencies: draft.dependencies,
      })
      await onSave(task.id, changes)
      baseline.current = { ...draft }; setDraft({ ...draft })
    } catch (error) { setError(error.message) } finally { setSaving(false) }
  }
  return <section ref={detailRef} tabIndex={-1} className="prototype-task-detail prototype-panel" aria-label="Task detail">
    <div className="prototype-section-head"><div><span className="spec-tag">TASK DETAIL · {task.id}</span><h3>{task.title}</h3></div><button className="btn btn-secondary" onClick={onClose}>Close task detail</button></div>
    {sample && <><div className="prototype-status-row"><span>Work: {WORK_STATES[task.work_status] || 'Not started'}</span><span>Sample evidence: {taskEvidence(project, task.id).label}</span><span>Live tests: not connected</span><span>Owner: you</span>{isOverdue(task) && <span>Overdue in sample</span>}</div>
    <div className="prototype-readiness"><strong>{readiness.length ? 'Review before starting' : 'Ready to start · basic checks met'}</strong>{readiness.length ? <ul>{readiness.map(reason => <li key={reason}>{reason}</li>)}</ul> : <p>Description, criteria and direct dependencies are ready. This does not mean the task is complete or tested.</p>}</div>
    </>}
    {!sample && <p>Saved status: {task.completed ? "Complete" : "Open"}</p>}
    <form className="prototype-form" onSubmit={submit}>
      <label>Task title<input required readOnly={saving} value={draft.title} onChange={e => setDraft({ ...draft, title: e.target.value })}/></label>
      {extendedTask && <>
      <label>Task outcome<textarea rows={3} readOnly={saving} value={draft.description} onChange={e => setDraft({ ...draft, description: e.target.value })}/></label>
      <label>Acceptance criteria — one per line<textarea rows={4} readOnly={saving} value={draft.acceptance_criteria} onChange={e => setDraft({ ...draft, acceptance_criteria: e.target.value })}/></label>
      <div className="prototype-form-grid"><label>Priority<select disabled={saving} value={draft.priority} onChange={e => setDraft({ ...draft, priority:e.target.value })}><option value="low">Low</option><option value="normal">Normal</option><option value="high">High</option></select></label>
        <label>Due date (optional)<input type="date" name="due_date" readOnly={saving} value={draft.due_date} onChange={e => setDraft({ ...draft, due_date: e.target.value })}/></label>
        <label>Work status<select disabled={saving} value={draft.work_status} onChange={e => setDraft({ ...draft, work_status:e.target.value })}>{Object.entries(WORK_STATES).map(([value,label]) => <option key={value} value={value}>{label}</option>)}</select></label>
      </div>
      <fieldset disabled={saving}><legend>Direct dependencies</legend><p>Accept a dependency’s completion explicitly to clear its readiness warning.</p>{tasks.filter(other => other.id !== task.id).map(other => <label className="prototype-checkbox-label" key={other.id}><input type="checkbox" checked={draft.dependencies.includes(other.id)} onChange={e => setDraft({ ...draft, dependencies: e.target.checked ? [...draft.dependencies, other.id] : draft.dependencies.filter(id => id !== other.id) })}/>{other.title} · {WORK_STATES[other.work_status] || 'Not started'}</label>)}{tasks.length < 2 && <p>No other tasks to link.</p>}</fieldset>
      {sample && <p className="prototype-clock">Sample edits stay in memory and reset on reload.</p>}
      <p>Work status records progress. Test evidence is tracked separately.</p>
      </>}
      {!extendedTask && <label>Status<select value={draft.work_status} disabled={saving} onChange={e => setDraft({ ...draft, work_status: e.target.value })}><option value="planned">Open</option><option value="reported_done">Complete</option></select></label>}
      {error && <p role="alert">{error}</p>}
      <button className="btn btn-primary" type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save task details'}</button>
    </form>
    {!sample && <ProjectTaskEvidence projectId={project.id} task={task} request={evidenceRequest} signedIn={signedIn} />}
    {sample && <>
    {task.source_note_id && <div className="prototype-linked-records"><h4>Source meeting</h4><p>{project.notes.find(note => note.id === task.source_note_id)?.title || 'Source meeting unavailable'}</p><button className="btn btn-secondary" onClick={() => onNavigate('spec', task.source_note_id)}>Open source meeting →</button></div>}
    <TaskSubtasks task={task} onChange={onFollowupChange}/>
    <DevelopmentContinuity project={project} taskId={task.id} onChange={onFollowupChange} onOpenTask={onOpenTask} onNavigate={onNavigate}/>
    <ReminderPanel project={project} taskId={task.id} onChange={onFollowupChange} onOpenTask={onOpenTask}/>
    <div className="prototype-linked-records"><h4>Related project knowledge</h4><p>Project rule: {project.rules[0] || 'No rule recorded.'}</p>{project.decisions.filter(decision => task.decision_ids?.includes(decision.id)).map(decision => <button key={decision.id} className="btn btn-secondary" onClick={() => onNavigate('decisions')}>View decision: {decision.title} →</button>)}{!project.decisions.some(decision => task.decision_ids?.includes(decision.id)) && <p>No current decision linked to this task.</p>}<button className="btn btn-secondary" onClick={() => onNavigate('spec')}>Project brief & scope →</button><p>Sample file paths and commit references are shown in the evidence view. Document proposals and revision history are available in the Development Monitor. Live repository connections are not implemented yet.</p></div>
    </>}
  </section>
}
