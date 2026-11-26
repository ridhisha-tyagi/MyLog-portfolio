import { useState } from 'react'
import { pendingReviews } from '../prototype/reviews'
import { ActionReview, ReminderPanel } from './MeetingNotes'
import { ProposalReview } from './DocumentReview'
import { FeedbackReview } from './PrototypeCompletion'

export default function ReviewInbox({ project, onChange, onOpenTask, onNavigate }) {
  const [filter, setFilter] = useState('all')
  const [error, setError] = useState('')
  const all = pendingReviews(project)
  const entries = all.filter(item => filter === 'all' || item.kind === filter)
  return <section className="prototype-panel prototype-followup"><span className="spec-tag">YOUR DECISIONS</span><h2>Review inbox · {all.length}</h2><p>Drafts remain unapplied until you approve them. Reminder reviews preserve their selected triggers until you save a reviewed schedule.</p><label className="prototype-form">Review type<select value={filter} onChange={event => setFilter(event.target.value)}>{['all', 'action', 'feedback', 'document', 'decision', 'reminder'].map(kind => <option key={kind} value={kind}>{kind}</option>)}</select></label>
    {!entries.length && <p>No pending reviews in this view.</p>}
    {entries.map(entry => <div key={entry.id} id={`review-${entry.id}`} className="prototype-record-list">
      {entry.kind === 'action' && <><button className="btn btn-secondary" onClick={() => onNavigate('knowledge', `meeting-${entry.record.note_id}`)}>Open source meeting</button><ActionReview action={entry.record} onChange={onChange} onOpenTask={onOpenTask} taskExists={project.stages.some(stage => stage.tasks.some(task => task.id === entry.record.task_id))}/></>}
      {entry.kind === 'feedback' && <FeedbackReview item={entry.record} onChange={onChange} onOpenTask={onOpenTask}/>}
      {entry.kind === 'document' && <><ProposalReview proposal={entry.record} document={project.documents.find(item => item.id === entry.record.document_id)} project={project} onChange={onChange} onNavigate={onNavigate} onOpenTask={onOpenTask}/><button className="btn btn-secondary" onClick={() => onNavigate('knowledge', 'sample-documents')}>Open documents / prepare a fresh proposal</button></>}
      {entry.kind === 'decision' && <article className="prototype-record"><h3>{entry.title}</h3><p>{entry.record.decision}</p><p>{entry.record.reasoning}</p><div className="prototype-inline-actions"><button className="btn btn-secondary" onClick={() => onNavigate('decisions')}>Edit decision and rationale</button>{['active', 'superseded'].map(status => <button key={status} className="btn btn-secondary" onClick={async () => { try { await onChange(`/decisions/${entry.id}`, 'PATCH', { status }); setError('') } catch (error) { setError(error.message) } }}>{status === 'active' ? 'Approve decision' : 'Reject / supersede candidate'}</button>)}</div></article>}
      {entry.kind === 'reminder' && <ReminderPanel project={project} onChange={onChange} onOpenTask={onOpenTask} reminderIdFilter={entry.id}/>}
    </div>)}{error && <p role="alert">{error}</p>}
  </section>
}
