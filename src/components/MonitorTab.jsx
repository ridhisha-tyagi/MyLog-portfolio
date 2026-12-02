import { useEffect, useState } from 'react'
import DevelopmentContinuity, { SampleSourceConnections, TaskEvidence } from './DevelopmentContinuity'
import { projectTasks } from '../prototype/workspace'
import PrototypeCompletion from './PrototypeCompletion'
import WorkspaceConnection from './WorkspaceConnection'

export default function MonitorTab({
  currentProject,
  serverHealth,
  signedIn,
  projectBlockers,
  projectHistory,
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
  focusSection,
}) {
  const [subTab, setSubTab] = useState('timeline')
  useEffect(() => {
    if (focusSection === 'sample-source-connections') setSubTab('sources')
    else if (focusSection === 'sample-evidence-blockers') setSubTab('evidence')
    else if (focusSection?.startsWith('session-') || focusSection?.startsWith('event-')) setSubTab('timeline')
  }, [focusSection])

  const evidenceTasks = projectTasks(currentProject).filter(task =>
    currentProject.activity.some(event => event.task_id === task.id && ['test_result', 'completion_claim', 'commit'].includes(event.kind)))

  return (
    <div className="tab-pane monitor-pane">
      {/* Pane Banner */}
      <div className="ledger-header">
        <div>
          <span className="spec-tag">{currentProject.isPrototype ? 'DEVELOPMENT ACTIVITY · SIMULATED INTEGRATIONS' : 'PROJECT ACTIVITY'}</span>
          <h2>Development Monitor &amp; Health Cockpit</h2>
          <p className="spec-sub">
            {currentProject.isPrototype ? 'Connect read-only GitHub & Codex sources, inspect coding sessions, and compare completion claims against commits and test results.' : 'Review workspace activity, project blockers, and saved updates.'}
          </p>
        </div>
      </div>

      {currentProject.isPrototype && (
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
      )}

      {!currentProject.isPrototype && <WorkspaceConnection key={currentProject.id} projectId={currentProject.id} serverHealth={serverHealth} signedIn={signedIn} />}
      {currentProject.isPrototype && subTab === 'sources' && (
        <SampleSourceConnections project={currentProject} onChange={onFollowupChange}/>
      )}
      {currentProject.isPrototype && subTab === 'timeline' && <>
        <PrototypeCompletion mode="activity" project={currentProject} onChange={onFollowupChange} onOpenTask={onOpenTask} onNavigate={onNavigate}/>
        <DevelopmentContinuity project={currentProject} onChange={onFollowupChange} onOpenTask={onOpenTask} onNavigate={onNavigate}/>
      </>}
      {currentProject.isPrototype && subTab === 'evidence' && (
        evidenceTasks.length
          ? evidenceTasks.map(task => <TaskEvidence key={task.id} project={currentProject} taskId={task.id}/>)
          : <p className="prototype-panel">No task commit or test evidence recorded yet. Simulate a session in Sessions &amp; Timeline to inspect evidence vs. claims.</p>
      )}
      {/* Active Blockers Section (shown in Evidence & Blockers for prototype, or always for backend) */}
      {(!currentProject.isPrototype || subTab === 'evidence') && (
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

      {/* Daily Development Log / History (for non-prototype workspaces) */}
      {!currentProject.isPrototype && (
      <div className="monitor-history-section">
        <h3>Recorded activity ({projectHistory.length})</h3>
        <p className="spec-desc-sub">Updates saved after review appear here.</p>

        <div className="history-timeline">
          {projectHistory.length === 0 && (
            <div className="record-empty-state">
              No updates have been recorded yet.
            </div>
          )}

          {[...projectHistory].reverse().map((hist) => (
            <div key={hist.id} className="history-entry">
              <div className="history-bullet-col">
                <span className="history-bullet" aria-hidden="true"></span>
                <span className="history-trail-line" aria-hidden="true"></span>
              </div>
              <div className="history-entry-content">
                <div className="history-entry-head">
                  <span className="history-date">{hist.date}</span>
                  <span className="history-changes-badge">
                    {hist.applied_count} change{hist.applied_count === 1 ? '' : 's'} logged
                  </span>
                </div>
                <h4 className="history-summary">{hist.summary}</h4>
                {hist.details && (
                  <div className="history-details-pre">
                    {hist.details}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
      )}
    </div>
  )
}
