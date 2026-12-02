import { useDraftGuard } from '../utils/draftGuard'
import { useState } from 'react'
import { DecisionHistory } from './PrototypeCompletion'
import { projectTasks, WORK_STATES } from '../prototype/workspace'
import { taskEvidence } from '../prototype/continuity'

export default function DecisionLedgerTab({
  projectDecisions,
  isAddingDecision,
  setIsAddingDecision,
  newDecisionForm,
  setNewDecisionForm,
  handleCreateDecision,
  editingDecisionId,
  setEditingDecisionId,
  editDecisionForm,
  setEditDecisionForm,
  handleSaveEditDecision,
  handleDeleteDecision,
  sampleProject,
  onOpenTask,
}) {
  const original = projectDecisions.find(item => item.id === editingDecisionId)
  const dirty = Boolean(editingDecisionId && original && ['title', 'decision', 'reasoning', 'status'].some(key => (editDecisionForm[key] || '') !== (original[key] || ''))) || Boolean(isAddingDecision && (newDecisionForm.title || newDecisionForm.decision || newDecisionForm.reasoning))
  useDraftGuard(dirty, () => { setEditingDecisionId(null); setIsAddingDecision(false); setNewDecisionForm({ title: '', decision: '', reasoning: '', status: 'active' }) })
  const [filter, setFilter] = useState('all')
  const [searchQuery, setSearchQuery] = useState('')
  const linkedTasksPool = sampleProject ? projectTasks(sampleProject) : []

  const filteredDecisions = projectDecisions.filter((dec) => {
    if (filter !== 'all' && dec.status !== filter) return false
    if (!searchQuery.trim()) return true
    const q = searchQuery.toLowerCase()
    return (
      (dec.title || '').toLowerCase().includes(q) ||
      (dec.decision || '').toLowerCase().includes(q) ||
      (dec.reasoning || '').toLowerCase().includes(q)
    )
  })

  return (
    <div id="knowledge-decisions" className="tab-pane decision-ledger-pane">
      {sampleProject && <DecisionHistory project={sampleProject}/>}
      {/* Pane Header */}
      <div className="ledger-header">
        <div>
          <span className="spec-tag">AUDIT TRAIL</span>
          <h2>Architecture Decision Records (ADR)</h2>
          <p className="spec-sub">
            Permanent log of what was decided, why, and what was rejected. Prevents the AI from questioning or reversing approved decisions.
          </p>
        </div>
        <button
          type="button"
          className="btn-spec-action primary"
          onClick={() => setIsAddingDecision(true)}
        >
          <span>+ Log Decision</span>
        </button>
      </div>

      {/* Filter and Search Bar */}
      <div className="ledger-controls-row">
        <div className="ledger-filter-group" role="tablist" aria-label="Filter decisions by status">
          <button
            type="button"
            className={`filter-btn ${filter === 'all' ? 'active' : ''}`}
            onClick={() => setFilter('all')}
          >
            All ({projectDecisions.length})
          </button>
          <button
            type="button"
            className={`filter-btn ${filter === 'active' ? 'active' : ''}`}
            onClick={() => setFilter('active')}
          >
            Active ({projectDecisions.filter((d) => d.status === 'active').length})
          </button>
          <button
            type="button"
            className={`filter-btn ${filter === 'candidate' ? 'active' : ''}`}
            onClick={() => setFilter('candidate')}
          >
            Candidate ({projectDecisions.filter((d) => d.status === 'candidate').length})
          </button>
          <button
            type="button"
            className={`filter-btn ${filter === 'superseded' ? 'active' : ''}`}
            onClick={() => setFilter('superseded')}
          >
            Superseded ({projectDecisions.filter((d) => d.status === 'superseded').length})
          </button>
        </div>

        <div className="ledger-search-wrap">
          <input
            type="search"
            className="ledger-search-input"
            placeholder="Search decisions or rationale…"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
      </div>

      {/* New Decision Form */}
      {isAddingDecision && (
        <form
          className="record-edit-form elevated"
          onSubmit={(e) => {
            e.preventDefault()
            handleCreateDecision()
          }}
        >
          <div className="form-head">
            <h4>Log New Architecture Decision</h4>
            <span className="form-sub">Document an approved approach or policy</span>
          </div>
          <input
            className="record-input"
            placeholder="Decision Title (e.g., Client-side DB vs Cloud API)…"
            value={newDecisionForm.title}
            onChange={(e) => setNewDecisionForm({ ...newDecisionForm, title: e.target.value })}
            required
            autoFocus
          />
          <textarea
            className="record-textarea"
            rows={2}
            placeholder="What was decided (the approved solution)…"
            value={newDecisionForm.decision}
            onChange={(e) => setNewDecisionForm({ ...newDecisionForm, decision: e.target.value })}
            required
          />
          <textarea
            className="record-textarea"
            rows={2}
            placeholder="Context, rationale, and alternatives rejected (why we picked this)…"
            value={newDecisionForm.reasoning}
            onChange={(e) => setNewDecisionForm({ ...newDecisionForm, reasoning: e.target.value })}
          />
          <div className="form-row-split">
            <label className="field-label">
              <span>Status:</span>
              <select
                className="record-select"
                value={newDecisionForm.status}
                onChange={(e) => setNewDecisionForm({ ...newDecisionForm, status: e.target.value })}
              >
                <option value="active">Active (Confirmed / Enforced)</option>
                <option value="candidate">Candidate (Proposed / Evaluating)</option>
                <option value="superseded">Superseded (Replaced by newer decision)</option>
              </select>
            </label>
          </div>
          <div className="record-form-actions">
            <button
              type="button"
              className="btn-mini-cancel"
              onClick={() => {
                setIsAddingDecision(false)
                setNewDecisionForm({ title: '', decision: '', reasoning: '', status: 'active' })
              }}
            >
              Cancel
            </button>
            <button type="submit" className="btn-mini-save">
              Save to Decision Ledger
            </button>
          </div>
        </form>
      )}

      {/* Decisions Stream */}
      <div className="ledger-stream">
        {filteredDecisions.length === 0 && (
          <div className="record-empty-state">
            {searchQuery
              ? `No decisions matching "${searchQuery}".`
              : 'No decisions recorded in this category yet. Click "+ Log Decision" to document architectural choices.'}
          </div>
        )}

        {filteredDecisions.map((dec, idx) => {
          const isEditing = editingDecisionId === dec.id
          if (isEditing) {
            return (
              <form
                key={dec.id} id={`decision-${dec.id}`}
                className="record-edit-form"
                onSubmit={(e) => {
                  e.preventDefault()
                  handleSaveEditDecision(dec.id)
                }}
              >
                <input
                  className="record-input"
                  value={editDecisionForm.title}
                  onChange={(e) => setEditDecisionForm({ ...editDecisionForm, title: e.target.value })}
                  required
                />
                <textarea
                  className="record-textarea"
                  rows={2}
                  value={editDecisionForm.decision}
                  onChange={(e) => setEditDecisionForm({ ...editDecisionForm, decision: e.target.value })}
                  required
                />
                <textarea
                  className="record-textarea"
                  rows={2}
                  placeholder="Reasoning & context…"
                  value={editDecisionForm.reasoning}
                  onChange={(e) => setEditDecisionForm({ ...editDecisionForm, reasoning: e.target.value })}
                />
                <select
                  className="record-select"
                  value={editDecisionForm.status}
                  onChange={(e) => setEditDecisionForm({ ...editDecisionForm, status: e.target.value })}
                >
                  <option value="active">Active (Confirmed)</option>
                  <option value="candidate">Candidate (Proposed)</option>
                  <option value="superseded">Superseded (Replaced)</option>
                </select>
                <div className="record-form-actions">
                  <button
                    type="button"
                    className="btn-mini-cancel"
                    onClick={() => setEditingDecisionId(null)}
                  >
                    Cancel
                  </button>
                  <button type="submit" className="btn-mini-save">
                    Save Changes
                  </button>
                </div>
              </form>
            )
          }

          return (
            <article
              key={dec.id} id={`decision-${dec.id}`}
              className={`adr-card ${dec.status === 'candidate' ? 'is-candidate' : dec.status === 'superseded' ? 'is-superseded' : 'is-active'}`}
            >
              <div className="adr-header">
                <div className="adr-title-group">
                  <span className="adr-badge">ADR-{String(idx + 1).padStart(3, '0')}</span>
                  <h3 className="adr-title">{dec.title}</h3>
                </div>
                <div className="adr-meta-group">
                  <span className={`status-text-kicker ${dec.status}`}>
                    {dec.status.toUpperCase()}
                  </span>
                  <span className="adr-date">{dec.date || 'Recorded'}</span>
                  <div className="record-action-btns">
                    <button
                      type="button"
                      className="record-icon-btn"
                      title="Edit decision"
                      onClick={() => {
                        setEditingDecisionId(dec.id)
                        setEditDecisionForm({
                          title: dec.title,
                          decision: dec.decision,
                          reasoning: dec.reasoning || '',
                          status: dec.status || 'active',
                        })
                      }}
                    >
                      ✎
                    </button>
                    <button
                      type="button"
                      className="record-icon-btn delete"
                      title="Delete decision"
                      onClick={() => handleDeleteDecision(dec.id)}
                    >
                      🗑
                    </button>
                  </div>
                </div>
              </div>

              <div className="adr-content">
                <div className="adr-section">
                  <span className="adr-section-label">DECISION:</span>
                  <p className="adr-text primary">{dec.decision}</p>
                </div>

                {dec.reasoning && (
                  <div className="adr-section reasoning">
                    <span className="adr-section-label">CONTEXT &amp; RATIONALE:</span>
                    <p className="adr-text secondary">{dec.reasoning}</p>
                  </div>
                )}

                {sampleProject && (() => {
                  const linked = linkedTasksPool.filter(task => (task.decision_ids || []).includes(dec.id))
                  return (
                    <div className="adr-section">
                      <span className="adr-section-label">LINKED TASKS &amp; EVIDENCE:</span>
                      {linked.length ? (
                        <ul className="prototype-work-list" style={{ marginTop: '6px' }}>
                          {linked.map(task => (
                            <li key={task.id}>
                              {onOpenTask
                                ? <button type="button" onClick={() => onOpenTask(task.id)}>{task.title}</button>
                                : <strong>{task.title}</strong>}
                              <span>{WORK_STATES[task.work_status] || 'Not started'} · {taskEvidence(sampleProject, task.id).label}</span>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="adr-text secondary">No tasks linked yet. Link this ADR inside any task’s detail view.</p>
                      )}
                    </div>
                  )
                })()}
              </div>
            </article>
          )
        })}
      </div>
    </div>
  )
}
