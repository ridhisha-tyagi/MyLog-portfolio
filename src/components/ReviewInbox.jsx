import { useState } from 'react'
import { pendingReviews } from '../prototype/reviews'
import { detectScopeContradictions } from '../prototype/readiness'
import { ActionReview, ReminderPanel } from './MeetingNotes'
import { ProposalReview } from './DocumentReview'
import { FeedbackReview } from './PrototypeCompletion'
import { WORK_STATES } from '../prototype/workspace'

function describeProposalItem(item) {
  if (item.kind === 'task_status') return { badge: 'Task status', title: `${item.task_title || item.task_id} → ${WORK_STATES[item.work_status] || item.work_status}`, detail: item.note || '' }
  if (item.kind === 'task_edit') {
    const parts = []
    if (item.assignee) parts.push(`Assignee: ${item.assignee}`)
    if (item.priority) parts.push(`Priority: ${item.priority}`)
    if (item.archived) parts.push('Archive task')
    return { badge: 'Task update', title: item.task_title || item.task_id, detail: parts.join(' · ') }
  }
  if (item.kind === 'scope_add') return { badge: item.field === 'outOfScope' ? 'Out of scope' : item.field === 'rules' ? 'Project rule' : 'In scope', title: item.value, detail: 'Proposed scope/guardrail addition.' }
  if (item.kind === 'new_task') return { badge: 'New task', title: item.title, detail: item.description || '' }
  if (item.kind === 'decision') return { badge: 'Decision (ADR)', title: item.title, detail: `${item.decision}${item.reasoning ? ` · ${item.reasoning}` : ''}` }
  if (item.kind === 'blocker') return { badge: 'Blocker', title: item.description, detail: item.resolution_needed || '' }
  if (item.kind === 'open_question') return { badge: 'Open question', title: item.question, detail: 'Recorded in Brief / Overview open questions.' }
  return { badge: item.kind, title: item.title || item.description || 'Proposed update', detail: '' }
}

function GuardrailNotice({ warnings }) {
  if (!warnings?.length) return null
  return (
    <div className="prototype-readiness" role="status">
      <strong>Scope / ADR guardrail alert ({warnings.length})</strong>
      <ul>
        {warnings.map(item => <li key={item.rule}>{item.message}</li>)}
      </ul>
    </div>
  )
}

function ProposalItemReview({ project, proposal, onChange, onOpenTask }) {
  const items = proposal.items || []
  const [selected, setSelected] = useState(() => items.map(item => item.id))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const combinedText = `${proposal.summary || ''} ${proposal.source_text || ''} ${items.map(i => `${i.title || ''} ${i.description || ''} ${i.decision || ''} ${i.note || ''}`).join(' ')}`
  const warnings = detectScopeContradictions(project, combinedText)

  function toggle(id) {
    setSelected(prev => prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id])
  }

  async function submit(action) {
    setBusy(true); setError('')
    try {
      await onChange(`/proposals/${proposal.id}/${action}`, 'POST', action === 'approve' ? { selected_ids: selected } : {})
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <article className="prototype-record">
      <div className="prototype-inline-actions">
        <span className="spec-tag">{proposal.source === 'codex_simulated' ? 'CODEX SESSION PROPOSAL' : 'LILLY UPDATE PROPOSAL'}</span>
        <span>{proposal.created_at}</span>
      </div>
      <h3>{proposal.summary || 'Proposed workspace update'}</h3>
      {proposal.source_text && <p>Source input: “{proposal.source_text}”</p>}
      <GuardrailNotice warnings={warnings} />
      {items.length ? (
        <fieldset className="prototype-form" disabled={busy}>
          <legend>Select changes to apply</legend>
          {items.map(item => {
            const info = describeProposalItem(item)
            return (
              <label key={item.id} className="prototype-checkbox-label">
                <input type="checkbox" checked={selected.includes(item.id)} onChange={() => toggle(item.id)} />
                <span>
                  <strong>[{info.badge}]</strong> {info.title}
                  {info.detail && <><br /><small>{info.detail}</small></>}
                </span>
              </label>
            )
          })}
        </fieldset>
      ) : (
        <p>No structured items in this proposal.</p>
      )}
      <div className="prototype-inline-actions">
        <button type="button" className="btn btn-primary" disabled={busy || !selected.length} onClick={() => submit('approve')}>
          Approve selected ({selected.length})
        </button>
        <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => submit('reject')}>
          Discard proposal
        </button>
        {items.find(i => i.kind === 'task_status')?.task_id && onOpenTask && (
          <button type="button" className="btn btn-secondary" onClick={() => onOpenTask(items.find(i => i.kind === 'task_status').task_id)}>
            Inspect linked task
          </button>
        )}
      </div>
      {error && <p role="alert">{error}</p>}
    </article>
  )
}

export default function ReviewInbox({ project, onChange, onOpenTask, onNavigate }) {
  const [filter, setFilter] = useState('all')
  const [error, setError] = useState('')
  const all = pendingReviews(project)
  const entries = all.filter(item => filter === 'all' || item.kind === filter)
  return <section className="prototype-panel prototype-followup"><span className="spec-tag">YOUR DECISIONS</span><h2>Review inbox · {all.length}</h2><p>Drafts remain unapplied until you approve them. Reminder reviews preserve their selected triggers until you save a reviewed schedule.</p><label className="prototype-form">Review type<select value={filter} onChange={event => setFilter(event.target.value)}>{['all', 'proposal', 'action', 'feedback', 'document', 'decision', 'reminder'].map(kind => <option key={kind} value={kind}>{kind}</option>)}</select></label>
    {!entries.length && <p>No pending reviews in this view.</p>}
    {entries.map(entry => {
      const entryText = `${entry.title || ''} ${entry.record?.description || ''} ${entry.record?.decision || ''}`
      const entryWarnings = ['action', 'feedback', 'decision'].includes(entry.kind)
        ? detectScopeContradictions(project, entryText)
        : []
      return (
        <div key={entry.id} id={`review-${entry.id}`} className="prototype-record-list">
          {entryWarnings.length > 0 && <GuardrailNotice warnings={entryWarnings} />}
          {entry.kind === 'proposal' && <ProposalItemReview project={project} proposal={entry.record} onChange={onChange} onOpenTask={onOpenTask} />}
          {entry.kind === 'action' && <><button className="btn btn-secondary" onClick={() => onNavigate('knowledge', `meeting-${entry.record.note_id}`)}>Open source meeting</button><ActionReview action={entry.record} onChange={onChange} onOpenTask={onOpenTask} taskExists={project.stages.some(stage => stage.tasks.some(task => task.id === entry.record.task_id))}/></>}
          {entry.kind === 'feedback' && <FeedbackReview item={entry.record} onChange={onChange} onOpenTask={onOpenTask}/>}
          {entry.kind === 'document' && <><ProposalReview proposal={entry.record} document={project.documents.find(item => item.id === entry.record.document_id)} project={project} onChange={onChange} onNavigate={onNavigate} onOpenTask={onOpenTask}/><button className="btn btn-secondary" onClick={() => onNavigate('knowledge', 'sample-documents')}>Open documents / prepare a fresh proposal</button></>}
          {entry.kind === 'decision' && <article className="prototype-record"><h3>{entry.title}</h3><p>{entry.record.decision}</p><p>{entry.record.reasoning}</p><div className="prototype-inline-actions"><button className="btn btn-secondary" onClick={() => onNavigate('decisions')}>Edit decision and rationale</button>{['active', 'superseded'].map(status => <button key={status} className="btn btn-secondary" onClick={async () => { try { await onChange(`/decisions/${entry.id}`, 'PATCH', { status }); setError('') } catch (error) { setError(error.message) } }}>{status === 'active' ? 'Approve decision' : 'Reject / supersede candidate'}</button>)}</div></article>}
          {entry.kind === 'reminder' && <ReminderPanel project={project} onChange={onChange} onOpenTask={onOpenTask} reminderIdFilter={entry.id}/>}
        </div>
      )
    })}{error && <p role="alert">{error}</p>}
  </section>
}
