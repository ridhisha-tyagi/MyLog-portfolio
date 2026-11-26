import { useState } from 'react'
import { reviewableChanges } from '../utils/proposalReview'

export default function WorkspaceReview({ proposal, busy, unavailable, onApply, onDiscard, onOpenUpdate, onOpenActivity }) {
  const [selected, setSelected] = useState([])
  const changes = proposal ? reviewableChanges(proposal) : []

  return (
    <section className="prototype-panel" aria-labelledby="workspace-review-title" aria-busy={busy}>
      <h2 id="workspace-review-title">Review</h2>
      {!proposal ? <>
        <p>No changes are waiting for review.</p>
        <button type="button" className="btn btn-primary" disabled={busy} onClick={onOpenUpdate}>Log a development update</button>
      </> : <>
        <p>{proposal.summary || 'Lilly proposed changes from your development update.'}</p>
        {unavailable && <p role="status">This proposal can no longer be applied. Check Activity before requesting a new proposal.</p>}
        <p>Select the changes you want to save. Any items left unchecked will be dropped when you apply your selection.</p>
        {(proposal.replace_stages || proposal.completed_tasks?.length > 0 || proposal.updated_decisions?.length > 0) && (
          <p>Roadmap replacement and changes to existing tasks or decisions require manual editing in Plan or Knowledge.</p>
        )}
        {!changes.length && <p>This proposal has no additions that can be applied here.</p>}
        {changes.length > 0 && <fieldset className="prototype-form" disabled={busy || unavailable}>
          <legend>Changes available to apply</legend>
          {changes.map(change => (
            <label key={change.id} className="prototype-checkbox-label">
              <input type="checkbox" checked={selected.includes(change.id)} onChange={event => {
                const checked = event.target.checked
                setSelected(previous => checked ? [...previous, change.id] : previous.filter(id => id !== change.id))
              }} />
              <span><strong>{change.label}: {change.title}</strong>{change.detail && <span> · {change.detail}</span>}</span>
            </label>
          ))}
        </fieldset>}
        <div className="prototype-inline-actions">
          <button type="button" className="btn btn-primary" disabled={busy || unavailable || !selected.length} onClick={() => onApply(selected)}>Apply selected changes</button>
          <button type="button" className="btn btn-secondary" disabled={busy} onClick={onDiscard}>Discard proposal</button>
        </div>
      </>}
      {busy && <p role="status">{proposal ? 'Checking or saving your selection…' : 'Preparing your proposal…'}</p>}
      <button type="button" className="btn btn-secondary" onClick={onOpenActivity}>View recorded activity</button>
    </section>
  )
}
