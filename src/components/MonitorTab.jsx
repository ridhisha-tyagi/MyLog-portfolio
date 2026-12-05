import { useEffect, useState } from 'react'
import DevelopmentContinuity, { SampleSourceConnections, TaskEvidence } from './DevelopmentContinuity'
import { projectTasks } from '../prototype/workspace'
import PrototypeCompletion from './PrototypeCompletion'

export default function MonitorTab({
  currentProject,
  projectBlockers,
  isAddingBlocker,
  setIsAddingBlocker,
  newBlockerForm,
  setNewBlockerForm,
  handleCreateBlocker,
  editingBlockerId,
  setEditingBlockerId,
  editBlockerForm,
  setEditBlockerForm,
  handleSaveEditBlocker,
  handleDeleteBlocker,
  onFollowupChange,
  onOpenTask,
  onNavigate,
  onExportUsed,
  focusSection,
  focusSeq,
}) {
  const [subTab, setSubTab] = useState('timeline')
  useEffect(() => {
    if (focusSection === 'sample-source-connections') setSubTab('sources')
    else if (focusSection === 'sample-evidence-blockers') setSubTab('evidence')
    else if (focusSection?.startsWith('session-') || focusSection?.startsWith('event-')) setSubTab('timeline')
  }, [focusSection, focusSeq])

  useEffect(() => {
    if (
      subTab === 'evidence' &&
      currentProject?.id === 'sim-website' &&
      !(currentProject.tour_signals || []).includes('inspected_blocker')
    ) {
      onFollowupChange?.('/tour', 'POST', { complete_signal: 'inspected_blocker' }).catch(() => {})
    }
  }, [subTab, currentProject?.id])

  const evidenceTasks = projectTasks(currentProject).filter(task =>
    currentProject.activity.some(event => event.task_id === task.id && ['test_result', 'completion_claim', 'commit'].includes(event.kind)))

  return (
    <div className="tab-pane monitor-pane">
      {/* Pane Banner */}
      <div className="ledger-header">
        <div>
          <span className="spec-tag">DEVELOPMENT ACTIVITY · SIMULATED INTEGRATIONS</span>
          <h2>Development Monitor &amp; Health Cockpit</h2>
          <p className="spec-sub">
            Connect read-only GitHub &amp; Codex sources, inspect coding sessions, and compare completion claims against commits and test results.
          </p>
        </div>
      </div>

      <nav className="workspace-subtabs" aria-label="Activity sections">
        {[
          ['timeline', `Sessions & Timeline (${currentProject.sessions?.length || 0})`],
          ['sources', `Sources & Permissions (${currentProject.integrations?.github?.authorized ? 'Connected' : 'Setup'})`],
          ['evidence', `Evidence & Blockers (${evidenceTasks.length + projectBlockers.length})`],
        ].map(([id, label]) => (
          <button
            key={id}
            type="button"
            className={`workspace-subtab-btn ${subTab === id ? 'active' : ''}`}
            onClick={() => setSubTab(id)}
          >
            {label}
          </button>
        ))}
      </nav>

      {subTab === 'sources' && (
        <SampleSourceConnections project={currentProject} onChange={onFollowupChange}/>
      )}
      {subTab === 'timeline' && <>
        <PrototypeCompletion mode="activity" project={currentProject} onChange={onFollowupChange} onOpenTask={onOpenTask} onNavigate={onNavigate}/>
        <DevelopmentContinuity project={currentProject} onChange={onFollowupChange} onOpenTask={onOpenTask} onNavigate={onNavigate} onExportUsed={onExportUsed}/>
      </>}
      {subTab === 'evidence' && (
        <div id="sample-evidence-blockers" className="prototype-followup">
          {evidenceTasks.length
            ? evidenceTasks.map(task => <TaskEvidence key={task.id} project={currentProject} taskId={task.id} onChange={onFollowupChange} onOpenTask={onOpenTask}/>)
            : <p className="prototype-panel">No task commit or test evidence recorded yet. Simulate a session in Sessions &amp; Timeline to inspect evidence vs. claims.</p>}
        </div>
      )}
      {subTab === 'evidence' && (
      <div className="monitor-blockers-section">
        <div className="section-head-with-action">
          <div>
            <h3>Active Blockers &amp; Impediments ({projectBlockers.length})</h3>
            <p className="spec-desc-sub">Critical issues stopping work until a decision or dependency is cleared.</p>
          </div>
          <button
            type="button"
            className="btn-spec-action danger"
            onClick={() => setIsAddingBlocker(true)}
          >
            <span>+ Log Blocker</span>
          </button>
        </div>

        {isAddingBlocker && (
          <form
            className="record-edit-form elevated"
            onSubmit={(e) => {
              e.preventDefault()
              handleCreateBlocker()
            }}
          >
            <div className="form-head">
              <h4>Record Active Blocker</h4>
              <span className="form-sub">Flag an impediment that requires unblocking</span>
            </div>
            <textarea
              className="record-textarea"
              rows={2}
              placeholder="What is blocking development? (e.g., waiting for OAuth credentials)…"
              value={newBlockerForm.description}
              onChange={(e) => setNewBlockerForm({ ...newBlockerForm, description: e.target.value })}
              required
              autoFocus
            />
            <input
              className="record-input"
              placeholder="Resolution needed / Action owner (optional)…"
              value={newBlockerForm.resolution_needed}
              onChange={(e) => setNewBlockerForm({ ...newBlockerForm, resolution_needed: e.target.value })}
            />
            <div className="record-form-actions">
              <button
                type="button"
                className="btn-mini-cancel"
                onClick={() => {
                  setIsAddingBlocker(false)
                  setNewBlockerForm({ description: '', resolution_needed: '' })
                }}
              >
                Cancel
              </button>
              <button type="submit" className="btn-mini-save">
                Save Blocker
              </button>
            </div>
          </form>
        )}

        <div className="blockers-grid">
          {projectBlockers.length === 0 && !isAddingBlocker && (
            <div className="record-empty-state clean">
              <span>🎉 All clear! No active technical blockers recorded.</span>
            </div>
          )}

          {projectBlockers.map((blk) => {
            const isEditing = editingBlockerId === blk.id
            if (isEditing) {
              return (
                <form
                  key={blk.id}
                  className="record-edit-form"
                  onSubmit={(e) => {
                    e.preventDefault()
                    handleSaveEditBlocker(blk.id)
                  }}
                >
                  <textarea
                    className="record-textarea"
                    rows={2}
                    value={editBlockerForm.description}
                    onChange={(e) => setEditBlockerForm({ ...editBlockerForm, description: e.target.value })}
                    required
                  />
                  <input
                    className="record-input"
                    placeholder="Resolution needed…"
                    value={editBlockerForm.resolution_needed}
                    onChange={(e) => setEditBlockerForm({ ...editBlockerForm, resolution_needed: e.target.value })}
                  />
                  <div className="record-form-actions">
                    <button
                      type="button"
                      className="btn-mini-cancel"
                      onClick={() => setEditingBlockerId(null)}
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
              <div key={blk.id} className="blocker-item-card">
                <div className="blocker-card-head">
                  <span className="blocker-badge">BLOCKER</span>
                  <div className="record-action-btns">
                    <button
                      type="button"
                      className="record-icon-btn"
                      title="Edit blocker"
                      onClick={() => {
                        setEditingBlockerId(blk.id)
                        setEditBlockerForm({
                          description: blk.description,
                          resolution_needed: blk.resolution_needed || '',
                        })
                      }}
                    >
                      ✎
                    </button>
                    <button
                      type="button"
                      className="btn-resolve-pill"
                      title="Mark resolved and remove"
                      onClick={() => handleDeleteBlocker(blk.id)}
                    >
                      ✓ Resolve
                    </button>
                  </div>
                </div>
                <p className="blocker-desc">{blk.description}</p>
                {blk.resolution_needed && (
                  <div className="blocker-resolution-box">
                    <span className="resolution-label">Resolution Path:</span>
                    <span className="resolution-text">{blk.resolution_needed}</span>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </div>
      )}
    </div>
  )
}
