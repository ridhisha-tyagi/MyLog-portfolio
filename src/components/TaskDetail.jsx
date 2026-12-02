import { taskDraft, useDraftGuard } from '../utils/draftGuard'
import { useState, useRef, useEffect } from 'react'
import { ReminderPanel } from './MeetingNotes'
import DevelopmentContinuity from './DevelopmentContinuity'
import { TaskSubtasks } from './PrototypeCompletion'
import { taskEvidence } from '../prototype/continuity'
import { WORK_STATES, EFFORT_SIZES, taskReadiness, isOverdue } from '../prototype/workspace'
import { createsDependencyCycle, detectScopeContradictions } from '../prototype/readiness'
import { canSavePlanningFields } from '../utils/planningCapabilities'
import ProjectTaskEvidence from './ProjectTaskEvidence'

const CHECK_CYCLE = ['unverified', 'verified', 'failing']
const CHECK_LABELS = { unverified: 'Unverified', verified: 'Verified', failing: 'Failing' }
const QUICK_TAGS = ['bug', 'ux', 'api', 'docs', 'tech-debt']

export default function TaskDetail({ task, tasks, project, onSave, onClose, onNavigate, onFollowupChange, onOpenTask, evidenceRequest, signedIn }) {
  const sample = project.isPrototype === true
  const extendedTask = sample || canSavePlanningFields(project, 'extendedTask')
  const detailRef = useRef(null)
  useEffect(() => { detailRef.current?.focus({ preventScroll: true }); detailRef.current?.scrollIntoView({ block: 'start', behavior: 'instant' }) }, [])
  const [draft, setDraft] = useState(() => taskDraft(task))
  const baseline = useRef(taskDraft(task))
  const dirty = JSON.stringify(draft) !== JSON.stringify(baseline.current)
  useDraftGuard(dirty, () => { const saved = taskDraft(task); baseline.current = saved; setDraft(saved) })
  useEffect(() => {
    if (!dirty) {
      const saved = taskDraft(task)
      baseline.current = saved
      setDraft(saved)
    }
  }, [task.revision, task.title, task.completed, task.work_status, task.assignee, task.estimate, task.archived, JSON.stringify(task.tags || []), JSON.stringify(task.decision_ids || []), JSON.stringify(task.criteria_checks || [])])

  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [commentAuthor, setCommentAuthor] = useState(() => project.members?.[0]?.name || 'You (Owner)')
  const [commentText, setCommentText] = useState('')
  const [commentBusy, setCommentBusy] = useState(false)
  const [commentError, setCommentError] = useState('')

  const [attKind, setAttKind] = useState('image')
  const [attName, setAttName] = useState('')
  const [attUrl, setAttUrl] = useState('')
  const [attNote, setAttNote] = useState('')
  const [attBusy, setAttBusy] = useState(false)
  const [attError, setAttError] = useState('')
  const [brokenImages, setBrokenImages] = useState({})

  const readiness = taskReadiness(task, tasks)
  const decisions = project.decisions || []
  const members = project.members || [{ id: 'member-owner', name: 'You (Owner)', role: 'Builder' }]
  const stages = project.stages || []
  const currentStage = stages.find(stage => stage.milestones?.some(m => m.tasks?.some(t => t.id === task.id)))
  const parsedCriteria = draft.acceptance_criteria.split('\n').map(item => item.trim()).filter(Boolean)
  const criteriaChecks = parsedCriteria.map((_, idx) => draft.criteria_checks?.[idx] || 'unverified')
  const contradictions = sample ? detectScopeContradictions(project, `${draft.title} ${draft.description} ${draft.acceptance_criteria}`) : []

  useEffect(() => {
    function handleEsc(event) {
      if (event.key === 'Escape' && !dirty) onClose()
    }
    window.addEventListener('keydown', handleEsc)
    return () => window.removeEventListener('keydown', handleEsc)
  }, [dirty, onClose])

  function handleCriteriaChange(nextText) {
    const nextLines = nextText.split('\n').map(item => item.trim()).filter(Boolean)
    const nextChecks = nextLines.map((_, idx) => draft.criteria_checks?.[idx] || 'unverified')
    setDraft({ ...draft, acceptance_criteria: nextText, criteria_checks: nextChecks })
  }

  function cycleCriterionCheck(idx) {
    const current = criteriaChecks[idx] || 'unverified'
    const next = CHECK_CYCLE[(CHECK_CYCLE.indexOf(current) + 1) % CHECK_CYCLE.length]
    const updated = parsedCriteria.map((_, i) => i === idx ? next : (criteriaChecks[i] || 'unverified'))
    setDraft({ ...draft, criteria_checks: updated })
  }

  function addQuickTag(tag) {
    const existing = draft.tagsText.split(',').map(t => t.trim().toLowerCase()).filter(Boolean)
    if (existing.includes(tag)) return
    setDraft({ ...draft, tagsText: [...existing, tag].join(', ') })
  }

  async function handleMoveStage(targetStageId) {
    if (!sample || !onFollowupChange || !targetStageId || targetStageId === currentStage?.id) return
    setError('')
    try {
      await onFollowupChange(`/tasks/${task.id}/move`, 'POST', { target_stage_id: targetStageId })
    } catch (err) {
      setError(err.message)
    }
  }

  async function handlePostComment(event) {
    event.preventDefault()
    if (!commentText.trim() || commentBusy) return
    setCommentBusy(true); setCommentError('')
    try {
      await onFollowupChange(`/tasks/${task.id}/comments`, 'POST', { author: commentAuthor, text: commentText.trim() })
      setCommentText('')
    } catch (err) {
      setCommentError(err.message)
    } finally {
      setCommentBusy(false)
    }
  }

  async function handleDeleteComment(commentId) {
    setCommentError('')
    try {
      await onFollowupChange(`/tasks/${task.id}/comments/${commentId}`, 'DELETE', {})
    } catch (err) {
      setCommentError(err.message)
    }
  }

  function handleImageUpload(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    if (file.size > 250 * 1024) {
      setAttError('Choose an image smaller than 250 KB for browser storage, or link a hosted image URL.')
      return
    }
    setAttError('')
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setAttKind('image')
        setAttName(prev => prev || file.name)
        setAttUrl(reader.result)
      }
    }
    reader.readAsDataURL(file)
  }

  async function handleAddAttachment(event) {
    event.preventDefault()
    if (attBusy) return
    setAttBusy(true); setAttError('')
    try {
      await onFollowupChange(`/tasks/${task.id}/attachments`, 'POST', {
        name: attName.trim() || (attKind === 'image' ? 'Screenshot' : attKind === 'log' ? 'Error log' : 'Reference link'),
        kind: attKind,
        url: attUrl.trim(),
        note: attNote.trim(),
      })
      setAttName(''); setAttUrl(''); setAttNote('')
    } catch (err) {
      setAttError(err.message)
    } finally {
      setAttBusy(false)
    }
  }

  async function handleDeleteAttachment(attId) {
    setAttError('')
    try {
      await onFollowupChange(`/tasks/${task.id}/attachments/${attId}`, 'DELETE', {})
    } catch (err) {
      setAttError(err.message)
    }
  }

  async function submit(event) {
    event.preventDefault()
    if (saving) return
    if (!draft.title.trim()) { setError("Enter a task title."); return }
    if (extendedTask && createsDependencyCycle(tasks, task.id, draft.dependencies)) {
      setError('Choose dependencies that do not lead back to this task.')
      return
    }
    const dueDate = draft.due_date
    const parsedTags = [...new Set(draft.tagsText.split(',').map(t => t.trim().toLowerCase()).filter(Boolean))]
    setError(''); setSaving(true)
    try {
      const changes = { title: draft.title.trim() }
      if (!sample) changes.completed = ['reported_done', 'accepted_done'].includes(draft.work_status)
      if (extendedTask) Object.assign(changes, {
        description: draft.description.trim(),
        acceptance_criteria: parsedCriteria,
        ...(sample ? {
          criteria_checks: criteriaChecks,
          assignee: draft.assignee,
          tags: parsedTags,
          estimate: draft.estimate,
          archived: draft.archived,
        } : {}),
        priority: draft.priority,
        due_date: dueDate,
        work_status: draft.work_status,
        dependencies: draft.dependencies,
        decision_ids: draft.decision_ids,
      })
      await onSave(task.id, changes)
      const synced = { ...draft, criteria_checks: criteriaChecks, tagsText: parsedTags.join(', ') }
      baseline.current = synced; setDraft(synced)
    } catch (error) { setError(error.message) } finally { setSaving(false) }
  }

  return <section ref={detailRef} tabIndex={-1} className="prototype-task-detail prototype-panel" aria-label="Task detail">
    <div className="prototype-section-head">
      <div>
        <span className="spec-tag">TASK DETAIL · {task.id}</span>
        <h3>{task.title}</h3>
      </div>
      <div className="prototype-inline-actions">
        {sample && stages.length > 1 && currentStage && (
          <label className="task-stage-move-label">
            <span>Stage</span>
            <select aria-label="Move task to stage" value={currentStage.id} onChange={e => handleMoveStage(e.target.value)}>
              {stages.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </label>
        )}
        <button type="button" className="btn btn-secondary" onClick={onClose}>Close task detail</button>
      </div>
    </div>

    {sample && <>
      <div className="prototype-status-row">
        <span>Work: {WORK_STATES[task.work_status] || 'Not started'}</span>
        <span>Sample evidence: {taskEvidence(project, task.id).label}</span>
        <span>Owner: {task.assignee || 'Unassigned (solo)'}</span>
        {task.estimate && <span>Effort: {task.estimate}</span>}
        {task.archived && <span>Archived</span>}
        {isOverdue(task) && <span>Overdue in sample</span>}
      </div>
      <div className="prototype-readiness">
        <strong>{readiness.length ? 'Review before starting' : 'Ready to start · basic checks met'}</strong>
        {readiness.length ? <ul>{readiness.map(reason => <li key={reason}>{reason}</li>)}</ul> : <p>Description, criteria and direct dependencies are ready. This does not mean the task is complete or tested.</p>}
      </div>
      {contradictions.length > 0 && (
        <div className="prototype-readiness" role="status">
          <strong>Scope / ADR guardrail check ({contradictions.length})</strong>
          <ul>
            {contradictions.map(item => <li key={item.rule}>{item.message}</li>)}
          </ul>
        </div>
      )}
    </>}
    {!sample && <p>Saved status: {task.completed ? "Complete" : "Open"}</p>}

    <form className="prototype-form" onSubmit={submit}>
      <label>Task title<input required readOnly={saving} value={draft.title} onChange={e => setDraft({ ...draft, title: e.target.value })}/></label>
      {extendedTask && <>
        <label>Task outcome<textarea rows={3} readOnly={saving} value={draft.description} onChange={e => setDraft({ ...draft, description: e.target.value })}/></label>
        <label>Acceptance criteria — one per line<textarea rows={4} readOnly={saving} value={draft.acceptance_criteria} onChange={e => handleCriteriaChange(e.target.value)}/></label>
        {sample && parsedCriteria.length > 0 && (
          <fieldset disabled={saving}>
            <legend>Criterion verification matrix ({criteriaChecks.filter(s => s === 'verified').length}/{parsedCriteria.length} verified)</legend>
            <p>Click each criterion state to track which individual checks are verified, failing, or unverified before marking Accepted done.</p>
            <div className="prototype-record-list">
              {parsedCriteria.map((criterion, idx) => {
                const state = criteriaChecks[idx] || 'unverified'
                return (
                  <div key={`${idx}-${criterion}`} className="prototype-inline-actions">
                    <button
                      type="button"
                      className={`btn btn-sm ${state === 'verified' ? 'btn-primary' : 'btn-secondary'}`}
                      onClick={() => cycleCriterionCheck(idx)}
                    >
                      {CHECK_LABELS[state]}
                    </button>
                    <span>{criterion}</span>
                  </div>
                )
              })}
            </div>
          </fieldset>
        )}
        <div className="prototype-form-grid">
          <label>Priority
            <select disabled={saving} value={draft.priority} onChange={e => setDraft({ ...draft, priority: e.target.value })}>
              <option value="low">Low</option>
              <option value="normal">Normal</option>
              <option value="high">High</option>
            </select>
          </label>
          <label>Due date (optional)<input type="date" name="due_date" readOnly={saving} value={draft.due_date} onChange={e => setDraft({ ...draft, due_date: e.target.value })}/></label>
          <label>Work status
            <select disabled={saving} value={draft.work_status} onChange={e => setDraft({ ...draft, work_status: e.target.value })}>
              {Object.entries(WORK_STATES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          {sample && (
            <>
              <label>Assignee
                <select disabled={saving} value={draft.assignee} onChange={e => setDraft({ ...draft, assignee: e.target.value })}>
                  <option value="">Unassigned (solo)</option>
                  {members.map(m => <option key={m.id} value={m.name}>{m.name}</option>)}
                </select>
              </label>
              <label>Effort size
                <select disabled={saving} value={draft.estimate} onChange={e => setDraft({ ...draft, estimate: e.target.value })}>
                  {EFFORT_SIZES.map(size => <option key={size || 'none'} value={size}>{size || 'Unestimated'}</option>)}
                </select>
              </label>
              <label>Tags (comma-separated)
                <input
                  readOnly={saving}
                  placeholder="e.g. csv, ux, bug"
                  value={draft.tagsText}
                  onChange={e => setDraft({ ...draft, tagsText: e.target.value })}
                />
              </label>
            </>
          )}
        </div>
        {sample && (
          <div className="prototype-inline-actions">
            <span className="prototype-clock">Quick tags:</span>
            {QUICK_TAGS.map(tag => (
              <button key={tag} type="button" className="btn btn-secondary btn-sm" onClick={() => addQuickTag(tag)}>+{tag}</button>
            ))}
            <label className="prototype-checkbox-label" style={{ margin: 0, marginLeft: 'auto' }}>
              <input type="checkbox" checked={draft.archived} onChange={e => setDraft({ ...draft, archived: e.target.checked })} />
              Archive from active views
            </label>
          </div>
        )}
        <fieldset disabled={saving}>
          <legend>Direct dependencies</legend>
          <p>Accept a dependency’s completion explicitly to clear its readiness warning.</p>
          {tasks.filter(other => other.id !== task.id).map(other => <label className="prototype-checkbox-label" key={other.id}><input type="checkbox" checked={draft.dependencies.includes(other.id)} onChange={e => setDraft({ ...draft, dependencies: e.target.checked ? [...draft.dependencies, other.id] : draft.dependencies.filter(id => id !== other.id) })}/>{other.title} · {WORK_STATES[other.work_status] || 'Not started'}</label>)}
          {tasks.length < 2 && <p>No other tasks to link.</p>}
        </fieldset>
        {sample && <fieldset disabled={saving}>
          <legend>Linked decisions (ADRs)</legend>
          <p>Connect the architectural decisions that explain why this task is shaped this way.</p>
          {decisions.map(dec => <label className="prototype-checkbox-label" key={dec.id}><input type="checkbox" checked={draft.decision_ids.includes(dec.id)} onChange={e => setDraft({ ...draft, decision_ids: e.target.checked ? [...draft.decision_ids, dec.id] : draft.decision_ids.filter(id => id !== dec.id) })}/>{dec.title} ({dec.status})</label>)}
          {!decisions.length && <p>No decisions recorded yet. Add one in Knowledge → Decisions.</p>}
        </fieldset>}
        {sample && <p className="prototype-clock">Sample edits persist in browser storage. Use Reset session edits in the top banner to restore the sample.</p>}
        <p>Work status records progress. Test evidence is tracked separately.</p>
      </>}
      {!extendedTask && <label>Status<select value={draft.work_status} disabled={saving} onChange={e => setDraft({ ...draft, work_status: e.target.value })}><option value="planned">Open</option><option value="reported_done">Complete</option></select></label>}
      {error && <p role="alert">{error}</p>}
      <button className="btn btn-primary" type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save task details'}</button>
    </form>

    {!sample && <ProjectTaskEvidence projectId={project.id} task={task} request={evidenceRequest} signedIn={signedIn} />}
    {sample && <>
      {task.source_note_id && <div className="prototype-linked-records"><h4>Source meeting</h4><p>{project.notes.find(note => note.id === task.source_note_id)?.title || 'Source meeting unavailable'}</p><button type="button" className="btn btn-secondary" onClick={() => onNavigate('spec', task.source_note_id)}>Open source meeting →</button></div>}
      <TaskSubtasks task={task} onChange={onFollowupChange}/>

      {/* Visual Context & Attachments */}
      <section className="prototype-panel prototype-form" aria-label="Task attachments">
        <h3>Visual Context &amp; Attachments ({(task.attachments || []).length})</h3>
        <p>Attach UI screenshots, error logs, or design links so context stays beside the task.</p>
        {(task.attachments || []).length > 0 && (
          <div className="task-attachment-grid">
            {(task.attachments || []).map(att => (
              <article key={att.id} className="prototype-record">
                <div className="prototype-section-head">
                  <div>
                    <strong>{att.name}</strong>
                    <span className="prototype-clock"> · {att.kind}</span>
                  </div>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => handleDeleteAttachment(att.id)}>Remove</button>
                </div>
                {att.kind === 'image' && att.url && !brokenImages[att.id] && (
                  <img
                    src={att.url}
                    alt={att.name}
                    referrerPolicy="no-referrer"
                    className="task-attachment-img"
                    onError={() => setBrokenImages(prev => ({ ...prev, [att.id]: true }))}
                  />
                )}
                {att.kind === 'image' && brokenImages[att.id] && (
                  <div className="task-attachment-fallback">Image preview unavailable: {att.name}</div>
                )}
                {att.kind === 'link' && att.url && (
                  <p className="prototype-clock">{att.url}</p>
                )}
                {att.kind === 'log' && att.note && (
                  <pre className="prototype-context-preview">{att.note}</pre>
                )}
                {att.kind !== 'log' && att.note && <p>{att.note}</p>}
              </article>
            ))}
          </div>
        )}
        <form className="prototype-form" onSubmit={handleAddAttachment}>
          <div className="prototype-form-grid">
            <label>Attachment type
              <select value={attKind} onChange={e => setAttKind(e.target.value)} disabled={attBusy}>
                <option value="image">Screenshot / Image</option>
                <option value="link">Reference link / PR</option>
                <option value="log">Error / Terminal log</option>
              </select>
            </label>
            <label>Label
              <input placeholder="e.g. CSV error mockup" value={attName} onChange={e => setAttName(e.target.value)} disabled={attBusy} />
            </label>
            {attKind === 'image' ? (
              <label>Image URL or upload (&lt;250 KB)
                <input placeholder="https://… or choose file below" value={attUrl} onChange={e => setAttUrl(e.target.value)} disabled={attBusy} />
              </label>
            ) : attKind === 'link' ? (
              <label>Reference URL
                <input placeholder="https://…" value={attUrl} onChange={e => setAttUrl(e.target.value)} disabled={attBusy} />
              </label>
            ) : (
              <label>Command or source note (optional)
                <input placeholder="e.g. npm test output" value={attUrl} onChange={e => setAttUrl(e.target.value)} disabled={attBusy} />
              </label>
            )}
          </div>
          {attKind === 'image' && (
            <label>Upload screenshot file
              <input type="file" accept="image/*" onChange={handleImageUpload} disabled={attBusy} />
            </label>
          )}
          <label>{attKind === 'log' ? 'Paste error or terminal output' : 'Context note (optional)'}
            <textarea rows={2} value={attNote} onChange={e => setAttNote(e.target.value)} disabled={attBusy} />
          </label>
          {attError && <p role="alert">{attError}</p>}
          <button type="submit" className="btn btn-secondary" disabled={attBusy}>{attBusy ? 'Attaching…' : 'Add attachment'}</button>
        </form>
      </section>

      {/* Threaded Comments & Handoff Notes */}
      <section className="prototype-panel prototype-form" aria-label="Task comments">
        <h3>Comments &amp; Handoff Notes ({(task.comments || []).length})</h3>
        <p>Lightweight thread for yourself a week from now or collaborators on this task.</p>
        {(task.comments || []).length ? (
          <div className="prototype-record-list">
            {(task.comments || []).map(comment => (
              <article key={comment.id} className="prototype-record">
                <div className="prototype-section-head">
                  <span className="prototype-clock"><strong>{comment.author}</strong> · {comment.created_at?.slice(0, 16).replace('T', ' ')}</span>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => handleDeleteComment(comment.id)}>Delete</button>
                </div>
                <p className="prototype-preserve-lines">{comment.text}</p>
              </article>
            ))}
          </div>
        ) : (
          <p className="prototype-clock">No comments on this task yet.</p>
        )}
        <form className="prototype-form" onSubmit={handlePostComment}>
          {members.length > 1 && (
            <div className="prototype-inline-actions">
              <label>Posting as
                <select value={commentAuthor} onChange={e => setCommentAuthor(e.target.value)} disabled={commentBusy}>
                  {members.map(m => <option key={m.id} value={m.name}>{m.name}</option>)}
                </select>
              </label>
              <span className="prototype-clock">Mention:</span>
              {members.map(m => (
                <button key={m.id} type="button" className="btn btn-secondary btn-sm" onClick={() => setCommentText(prev => `${prev}${prev && !prev.endsWith(' ') ? ' ' : ''}@${m.name.split(' ')[0]} `)}>
                  @{m.name.split(' ')[0]}
                </button>
              ))}
            </div>
          )}
          <label>New note or @mention
            <textarea rows={2} placeholder="Leave decision context, edge-case notes, or a handoff question…" value={commentText} onChange={e => setCommentText(e.target.value)} disabled={commentBusy} />
          </label>
          {commentError && <p role="alert">{commentError}</p>}
          <button type="submit" className="btn btn-secondary" disabled={commentBusy || !commentText.trim()}>{commentBusy ? 'Posting…' : 'Post comment'}</button>
        </form>
      </section>

      <DevelopmentContinuity project={project} taskId={task.id} onChange={onFollowupChange} onOpenTask={onOpenTask} onNavigate={onNavigate}/>
      <ReminderPanel project={project} taskId={task.id} onChange={onFollowupChange} onOpenTask={onOpenTask}/>
      <div className="prototype-linked-records">
        <h4>Related project knowledge</h4>
        <p>Project rule: {project.rules[0] || 'No rule recorded.'}</p>
        {project.decisions.filter(decision => task.decision_ids?.includes(decision.id)).map(decision => <button key={decision.id} type="button" className="btn btn-secondary" onClick={() => onNavigate('decisions')}>View decision: {decision.title} →</button>)}
        {!project.decisions.some(decision => task.decision_ids?.includes(decision.id)) && <p>No current decision linked to this task.</p>}
        <button type="button" className="btn btn-secondary" onClick={() => onNavigate('spec')}>Project brief &amp; scope →</button>
        <p>Sample file paths, simulated commits, and verification outcomes are shown in the evidence view. Connect sources or simulate new commits in Activity.</p>
      </div>
    </>}
  </section>
}
