import { useDraftGuard } from '../utils/draftGuard'
import { useEffect, useRef, useState } from 'react'
import { projectTasks } from '../prototype/workspace'
import { currentRevision, documentFreshness } from '../prototype/documents'
import { recipientSnapshot, statusProjection } from '../prototype/sharing'

// Receives only the recipient projection. No owner records or internal links.
export function RecipientStatus({ content, version, publishedAt }) {
  return <article className="prototype-recipient-card">
    <span className="spec-tag">MYLOG · READ-ONLY SAMPLE STATUS</span><h2>{content.project_name}</h2>
    <p>{version ? `Published sample · version ${version} · ${publishedAt} (UTC)` : 'Unpublished preview · visible only to you'}</p>
    {content.goal && <section><h3>Project goal</h3><p>{content.goal}</p></section>}
    {content.milestones && <section><h3>Milestone progress</h3>{content.milestones.length ? <ul>{content.milestones.map((milestone, index) => <li key={index}>{milestone.title} · {milestone.accepted_tasks} of {milestone.total_tasks} tasks accepted complete</li>)}</ul> : <p>No milestones recorded.</p>}<p>Recorded progress is separate from test verification.</p></section>}
    {content.tasks && <section><h3>Selected work</h3><ul>{content.tasks.map((task, index) => <li key={index}>{task.title} · {task.work_status}</li>)}</ul></section>}
    {content.approved_update && <section><h3>{content.approved_update.title} · revision {content.approved_update.revision}</h3><p><strong>{content.approved_update.freshness}</strong></p><p className="prototype-preserve-lines">{content.approved_update.content}</p></section>}
    {content.next_steps && <section><h3>Next steps</h3><p className="prototype-preserve-lines">{content.next_steps}</p></section>}
    <p>This is a local prototype snapshot, not a public status page. No live integration or verified delivery is implied.</p>
  </article>
}

function RecipientDialog({ result, onClose }) {
  const ref = useRef(null)
  useEffect(() => {
    const previous = document.activeElement
    const dialog = ref.current
    dialog.showModal()
    return () => { dialog.close(); previous?.focus() }
  }, [])
  return <dialog ref={ref} className="prototype-recipient-dialog" aria-label="Local recipient preview" onCancel={onClose}>
    <div className="prototype-preview-toolbar"><span>Owner preview of recipient view</span><button className="btn btn-secondary" onClick={onClose}>Return to workspace</button></div>
    {result.status === 200 ? <RecipientStatus content={result.data.content} version={result.data.version} publishedAt={result.data.published_at}/> : <article className="prototype-recipient-card"><span className="spec-tag">MYLOG · SAMPLE LINK UNAVAILABLE</span><h2>Status unavailable</h2><p>{result.error}</p><p>No internal workspace content is available through this view.</p></article>}
  </dialog>
}

export default function StatusSharing({ project, onChange }) {
  const [selection, setSelection] = useState(() => structuredClone(project.sharing.draft?.selection || { goal: true, milestones: true, task_ids: [], document_id: '', next_steps: '' }))
  const selectionBaseline = useRef(structuredClone(selection))
  useDraftGuard(JSON.stringify(selection) !== JSON.stringify(project.sharing.draft?.selection || selectionBaseline.current), () => setSelection(structuredClone(project.sharing.draft?.selection || selectionBaseline.current)))
  const [recipientId, setRecipientId] = useState(null)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const [acknowledgeStale, setAcknowledgeStale] = useState(false)
  const [confirmRevoke, setConfirmRevoke] = useState(false)
  const tasks = projectTasks(project)
  const active = project.sharing.publications.find(item => !item.revoked)
  const last = project.sharing.publications.at(-1)
  const draft = project.sharing.draft
  const dirty = draft && JSON.stringify(selection) !== JSON.stringify(draft.selection)
  let outdated = false
  if (draft) { try { outdated = JSON.stringify(statusProjection(project, draft.selection)) !== JSON.stringify(draft.content) } catch { outdated = true } }
  async function run(action, body, message) {
    setNotice(''); setError('')
    try { await onChange(`/sharing/${action}`, 'POST', body); selectionBaseline.current = structuredClone(selection); setNotice(message); setConfirmRevoke(false); if (action === 'preview') setAcknowledgeStale(false) } catch (error) { setError(error.message) }
  }
  return <section className="prototype-panel prototype-followup" id="sample-status-sharing" aria-label="Client status sharing">
    <div><span className="spec-tag">CLIENT COMMUNICATION · LOCAL SAMPLE</span><h3>Share a selected status snapshot</h3></div>
    <p>Choose and inspect the exact recipient content. Notes, internal blockers, prompts, logs, file paths and detailed evidence are not copied automatically. Selected text or document content may contain internal information; review it before publishing.</p>
    <form className="prototype-form" onSubmit={event => { event.preventDefault(); run('preview', { selection }, 'Preview prepared. Inspect the recipient content before publishing.') }}>
      <p>Project title is included: <strong>{project.name}</strong></p>
      <label className="prototype-checkbox-label"><input type="checkbox" checked={selection.goal} onChange={event => setSelection({ ...selection, goal: event.target.checked })}/>Include project goal</label>
      <label className="prototype-checkbox-label"><input type="checkbox" checked={selection.milestones} onChange={event => setSelection({ ...selection, milestones: event.target.checked })}/>Include milestone progress</label>
      <fieldset><legend>Selected tasks · titles and recorded work status only</legend>{tasks.map(task => <label className="prototype-checkbox-label" key={task.id}><input type="checkbox" checked={selection.task_ids.includes(task.id)} onChange={event => setSelection({ ...selection, task_ids: event.target.checked ? [...selection.task_ids, task.id] : selection.task_ids.filter(id => id !== task.id) })}/>{task.title}</label>)}{!tasks.length && <p>No tasks available.</p>}</fieldset>
      <label>Approved document update (optional)<select value={selection.document_id} onChange={event => setSelection({ ...selection, document_id: event.target.value })}><option value="">Exclude document content</option>{project.documents.map(document => <option key={document.id} value={document.id}>{document.title} · revision {currentRevision(document).number} · {documentFreshness(project, document)}</option>)}</select></label>
      <label>Owner-written next steps (optional)<textarea rows={3} value={selection.next_steps} onChange={event => setSelection({ ...selection, next_steps: event.target.value })}/></label>
      <button className="btn btn-secondary" type="submit">Prepare recipient preview</button>
    </form>
    {draft && <div className="prototype-record"><h4>Review before {active ? 'republication' : 'publication'}</h4>{(dirty || outdated) && <p role="status">{dirty ? 'Your selection changed.' : 'Linked content changed.'} Prepare and inspect a new preview before publishing.</p>}<RecipientStatus content={draft.content}/>{draft.content.approved_update?.freshness.startsWith('Review needed') && <label className="prototype-checkbox-label"><input type="checkbox" checked={acknowledgeStale} onChange={event => setAcknowledgeStale(event.target.checked)}/>I reviewed the freshness warning and choose to share this older approved content.</label>}<p>Publishing confirms that you approve this exact content for the local recipient view.</p><button className="btn btn-primary" disabled={dirty || outdated || (draft.content.approved_update?.freshness.startsWith('Review needed') && !acknowledgeStale)} onClick={() => run('publish', { draft_id: draft.id, acknowledge_stale: acknowledgeStale }, 'Local snapshot published. Internal edits will not change it until you explicitly republish.')}>{active ? 'Approve & republish snapshot' : 'Approve & publish local snapshot'}</button></div>}
    <div className="prototype-record"><h4>{active ? `Published snapshot · version ${active.version}` : 'No active published snapshot'}</h4>
      <p>Browser memory only. A sample link cannot be opened by another person, on another device, or after a reload/reset. Real public sharing requires the demo backend.</p>
      {last && <><p>Local sample link identifier: <code>mylog-sample:{last.id}</code> · {last.revoked ? 'revoked' : 'active'}</p><div className="prototype-inline-actions"><button className="btn btn-secondary" onClick={() => setRecipientId(last.id)}>{last.revoked ? 'Inspect unavailable recipient view' : 'Open read-only recipient view'}</button>{active && <button className="btn btn-secondary" onClick={() => setConfirmRevoke(true)}>Revoke sample link</button>}</div></>}
      {confirmRevoke && active && <div className="prototype-record"><p>Revoke this sample link? Previously copied information cannot be recalled. Publishing again will create a different local link.</p><div className="prototype-inline-actions"><button className="btn btn-primary" onClick={() => run('revoke', { publication_id: active.id }, 'Sample link revoked. Its recipient view is now unavailable.')}>Confirm revocation</button><button className="btn btn-secondary" onClick={() => setConfirmRevoke(false)}>Keep link active</button></div></div>}
    </div>
    {notice && <p role="status">{notice}</p>}{error && <p role="alert">{error}</p>}
    {recipientId && <RecipientDialog result={recipientSnapshot(project, recipientId)} onClose={() => setRecipientId(null)}/>}
  </section>
}
