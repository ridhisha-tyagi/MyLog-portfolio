import { useDraftGuard } from '../utils/draftGuard'
import { useState } from 'react'
import { currentRevision, documentFreshness, documentSources } from '../prototype/documents'
import { taskEvidence } from '../prototype/continuity'

export function ProposalReview({ proposal, document, project, onChange, onNavigate, onOpenTask }) {
  const [draft, setDraft] = useState(proposal.content)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const current = currentRevision(document)
  const outdated = proposal.base_revision !== current.number || proposal.source_snapshot !== documentSources(project, document)
  const dirty = proposal.status === 'pending' && draft !== proposal.content
  useDraftGuard(dirty, () => setDraft(proposal.content))
  async function run(action, method = 'POST', body = {}) {
    setError(''); setNotice('')
    try { await onChange(`/document-proposals/${proposal.id}${action}`, method, body); setNotice(method === 'PATCH' ? 'Proposal edits saved. Approval is still required.' : 'Review recorded.') } catch (error) { setError(error.message) }
  }
  return <article className="prototype-record" aria-label={`Proposal for ${document.title}`}>
    <h4>Update proposal · {proposal.status}</h4><p>{proposal.reason}</p><p>Based on revision {proposal.base_revision} · Current revision {current.number}</p><div className="prototype-inline-actions">{proposal.source_ids.map(id => <button className="btn btn-secondary" key={id} onClick={() => {
      const task = project.stages.flatMap(stage => stage.tasks).find(item => item.id === id)
      if (task) onOpenTask?.(id)
      else if (project.sessions.some(item => item.id === id)) onNavigate?.('activity', 'session-' + id)
      else if (project.activity.some(item => item.id === id)) onNavigate?.('activity', 'event-' + id)
      else if (project.decisions.some(item => item.id === id)) onNavigate?.('knowledge', 'decision-' + id)
      else onNavigate?.('overview')
    }}>{project.sessions.find(item => item.id === id)?.objective || project.activity.find(item => item.id === id)?.summary || project.decisions.find(item => item.id === id)?.title || project.stages.flatMap(stage => stage.tasks).find(item => item.id === id)?.title || 'Project brief'} →</button>)}</div>
    {outdated && proposal.status === 'pending' && <p className="prototype-readiness"><strong>Outdated proposal — approval blocked</strong>The document or its linked records changed. Create a fresh proposal and review it; existing edits remain here for reference.</p>}
    <div className="prototype-document-comparison"><div><h4>Reviewed baseline · revision {proposal.base_revision}</h4><pre className="prototype-context-preview">{proposal.base_content}</pre></div><div><h4>Proposed content</h4><pre className="prototype-context-preview">{proposal.content}</pre></div></div>
    {proposal.base_revision !== current.number && <details><summary>Inspect the newer current revision {current.number}</summary><pre className="prototype-context-preview">{current.content}</pre></details>}
    {proposal.status === 'pending' && <>
      <form className="prototype-form" onSubmit={event => { event.preventDefault(); run('', 'PATCH', { content: draft }) }}><label>Edit proposed document<textarea rows={12} required value={draft} onChange={event => setDraft(event.target.value)}/></label><button className="btn btn-secondary" type="submit" disabled={!dirty}>Save proposal edits</button></form>
      {dirty && <p>Save your edits before approving. Approval uses the saved proposal shown above.</p>}
      <div className="prototype-inline-actions"><button className="btn btn-primary" disabled={outdated || dirty} onClick={() => run('/approve')}>Approve saved proposal</button><button className="btn btn-secondary" onClick={() => run('/reject')}>Reject proposal</button></div>
    </>}
    {proposal.approved_revision && <p>Approved as revision {proposal.approved_revision}.</p>}
    {notice && <p role="status">{notice}</p>}{error && <p role="alert">{error}</p>}
  </article>
}

export default function DocumentReview({ project, onChange, onOpenTask, onNavigate }) {
  const [selectedId, setSelectedId] = useState(project.documents[0]?.id)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [restoreRevision, setRestoreRevision] = useState(null)
  const document = project.documents.find(item => item.id === selectedId) || project.documents[0]
  if (!document) return <p>No sample documents available.</p>
  const current = currentRevision(document)
  const conflicts = document.task_id ? taskEvidence(project, document.task_id).conflicts : []
  const proposals = project.document_proposals.filter(item => item.document_id === document.id)
  async function run(action, body = {}) {
    setError(''); setNotice('')
    try { await onChange(`/documents/${document.id}/${action}`, 'POST', body); setRestoreRevision(null); setNotice(action === 'restore' ? 'Earlier content restored as a new revision. History is preserved; freshness still depends on its original source records.' : 'Sample proposal ready below. Document content is unchanged until approval.') } catch (error) { setError(error.message) }
  }
  return <section className="prototype-panel prototype-followup" id="sample-documents" aria-label="Project documents and review">
    <div><span className="spec-tag">KNOWLEDGE MAINTENANCE · SAMPLE</span><h3>Project documents & review</h3></div>
    <p>Inspect approved document content, review proposed changes, and preserve revisions. Drafts are deterministic sample templates using saved linked records; no AI drafting or persistent storage is connected.</p>
    <label className="prototype-form">Document<select value={document.id} onChange={event => { setSelectedId(event.target.value); setRestoreRevision(null); setError(''); setNotice('') }}>{project.documents.map(item => <option key={item.id} value={item.id}>{item.title} · revision {currentRevision(item).number}</option>)}</select></label>
    <div className="prototype-record"><h4>{document.title} · revision {current.number}</h4><p><strong>{documentFreshness(project, document)}</strong></p><p>Freshness compares linked records, not correctness. Approval does not resolve development evidence conflicts.</p><p>{current.date} · {current.author} · {current.reason}</p><pre className="prototype-context-preview">{current.content}</pre>
      <div className="prototype-inline-actions">{document.task_id && <button className="btn btn-secondary" onClick={() => onOpenTask(document.task_id)}>Review linked task & evidence →</button>}{!!document.decision_ids.length && <button className="btn btn-secondary" onClick={() => onNavigate('decisions')}>Review linked decisions →</button>}{document.kind === 'brief' && <button className="btn btn-secondary" onClick={() => onNavigate('spec')}>Review project brief & scope →</button>}<button className="btn btn-primary" onClick={() => run('propose')}>Create / open sample update proposal</button></div>
    </div>
    {conflicts.map(conflict => <p className="prototype-readiness" key={conflict}><strong>Unresolved evidence conflict</strong>{conflict}</p>)}
    {!proposals.length && <p>No update proposals for this document yet.</p>}
    {proposals.slice().reverse().map(proposal => <ProposalReview key={proposal.id} proposal={proposal} document={document} project={project} onChange={onChange} onNavigate={onNavigate} onOpenTask={onOpenTask}/>)}
    <details><summary>Revision history & recovery · {document.revisions.length} revision(s)</summary><div className="prototype-record-list">{document.revisions.slice().reverse().map(revision => <article className="prototype-record" key={revision.number}><h4>Revision {revision.number}{revision.number === current.number ? ' · current' : ''}</h4><p>{revision.date} · {revision.author} · {revision.reason}</p><p>{documentFreshness(project, document, revision)}</p><pre className="prototype-context-preview">{revision.content}</pre>{revision.number !== current.number && <button className="btn btn-secondary" onClick={() => setRestoreRevision(revision.number)}>Review restoration of revision {revision.number}</button>}</article>)}</div></details>
    {restoreRevision !== null && <div className="prototype-record"><h4>Restore revision {restoreRevision}?</h4><p>This creates revision {current.number + 1} from the earlier content and preserves every existing revision. Its original freshness information is retained.</p><div className="prototype-inline-actions"><button className="btn btn-primary" onClick={() => run('restore', { revision: restoreRevision, expected_revision: current.number })}>Confirm restore as new revision</button><button className="btn btn-secondary" onClick={() => setRestoreRevision(null)}>Cancel restoration</button></div></div>}
    {notice && <p role="status">{notice}</p>}{error && <p role="alert">{error}</p>}
  </section>
}
