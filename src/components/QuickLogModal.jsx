import { useState, useEffect, useRef } from 'react'
import { ReminderPanel } from './MeetingNotes'

export default function QuickLogModal({
  initialTab = 'ai',
  onClose,
  currentProject,
  dailyUpdate,
  setDailyUpdate,
  isAnalyzing,
  handleSendUpdate,
  handleCreateDecision,
  handleCreateBlocker,
  addTaskToStage,
  onFollowupChange,
  onOpenTask,
}) {
  const [activeTab, setActiveTab] = useState(initialTab)
  const dialogRef = useRef(null)
  useEffect(() => {
    const previous = document.activeElement
    const dialog = dialogRef.current
    const focusable = () => [...dialog.querySelectorAll('button, input, textarea, select, [tabindex="0"]')].filter(el => !el.disabled && el.getClientRects().length)
    focusable()[0]?.focus()
    function onKey(event) {
      if (event.key === 'Escape') { event.preventDefault(); onClose() }
      if (event.key !== 'Tab') return
      const elements = focusable(), first = elements[0], last = elements.at(-1)
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus() }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus() }
    }
    dialog.addEventListener('keydown', onKey)
    return () => { dialog.removeEventListener('keydown', onKey); previous?.focus() }
  }, [])

  // Decision Form
  const [decTitle, setDecTitle] = useState('')
  const [decText, setDecText] = useState('')
  const [decReasoning, setDecReasoning] = useState('')
  const [decStatus, setDecStatus] = useState('active')

  // Blocker Form
  const [blkDesc, setBlkDesc] = useState('')
  const [blkResolution, setBlkResolution] = useState('')

  // Task Form
  const [selectedStageId, setSelectedStageId] = useState(currentProject?.stages?.[0]?.id || '')
  const [taskTitle, setTaskTitle] = useState('')


  function submitDecision(e) {
    e.preventDefault()
    if (!decTitle.trim() || !decText.trim()) return
    handleCreateDecision({
      title: decTitle.trim(),
      decision: decText.trim(),
      reasoning: decReasoning.trim(),
      status: decStatus,
    })
    onClose()
  }

  function submitBlocker(e) {
    e.preventDefault()
    if (!blkDesc.trim()) return
    handleCreateBlocker({
      description: blkDesc.trim(),
      resolution_needed: blkResolution.trim(),
    })
    onClose()
  }

  function submitTask(e) {
    e.preventDefault()
    if (!taskTitle.trim() || !selectedStageId) return
    addTaskToStage(selectedStageId, taskTitle.trim())
    onClose()
  }

  return (
    <div className="app-modal-backdrop" onClick={onClose}>
      <div ref={dialogRef} role="dialog" aria-modal="true" aria-label="Quick log" className="app-modal-card quick-log-modal" onClick={(e) => e.stopPropagation()}>
        {/* Modal Header */}
        <div className="app-modal-header">
          <div className="quick-modal-nav" role="tablist">
            <button
              type="button"
              className={`quick-tab-btn ${activeTab === 'ai' ? 'active' : ''}`}
              onClick={() => setActiveTab('ai')}
            >
              ⚡ AI Update
            </button>
            <button
              type="button"
              className={`quick-tab-btn ${activeTab === 'decision' ? 'active' : ''}`}
              onClick={() => setActiveTab('decision')}
            >
              ⚖️ Decision
            </button>
            <button
              type="button"
              className={`quick-tab-btn ${activeTab === 'blocker' ? 'active' : ''}`}
              onClick={() => setActiveTab('blocker')}
            >
              ⚠️ Blocker
            </button>
            <button
              type="button"
              className={`quick-tab-btn ${activeTab === 'task' ? 'active' : ''}`}
              onClick={() => setActiveTab('task')}
            >
              📌 Task
            </button>
            {currentProject?.isPrototype && (
              <button
                type="button"
                className={`quick-tab-btn ${activeTab === 'reminder' ? 'active' : ''}`}
                onClick={() => setActiveTab('reminder')}
              >
                🔔 Reminder
              </button>
            )}
          </div>
          <button
            type="button"
            className="app-modal-close"
            onClick={onClose}
            aria-label="Close"
          >
            ✕
          </button>
        </div>

        {/* Modal Content per Tab */}
        <div className="quick-log-body">
          {/* AI Log */}
          {activeTab === 'ai' && (
            <div className="quick-tab-pane">
              <h3>Log Daily Update via AI Assistant</h3>
              <p className="spec-desc-sub">
                Type what you worked on, decided, or are stuck on. Lilly will draft reviewable changes—nothing mutates your plan until you approve in Review.
              </p>
              <textarea
                className="spec-textarea"
                aria-label="Development update"
                rows={4}
                value={dailyUpdate}
                onChange={(e) => setDailyUpdate(e.target.value)}
                placeholder="e.g., Finished CSV row validation, decided to limit CSV imports to 2 MB, blocked on date format rule…"
              />
              <div className="quick-modal-actions">
                <button type="button" className="btn-secondary" onClick={onClose}>
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn-primary"
                  disabled={isAnalyzing || !dailyUpdate.trim()}
                  onClick={() => {
                    handleSendUpdate(dailyUpdate)
                    onClose()
                  }}
                >
                  {isAnalyzing ? 'Analyzing…' : '⚡ Parse & Organize'}
                </button>
              </div>
            </div>
          )}

          {/* Decision */}
          {activeTab === 'decision' && (
            <form onSubmit={submitDecision} className="quick-tab-pane">
              <h3>Log Architecture Decision</h3>
              <p className="spec-desc-sub">Document an approved approach so it is permanently tracked.</p>
              <input
                className="record-input"
                placeholder="Decision Title…"
                value={decTitle}
                onChange={(e) => setDecTitle(e.target.value)}
                required
              />
              <textarea
                className="record-textarea"
                rows={2}
                placeholder="What was decided…"
                value={decText}
                onChange={(e) => setDecText(e.target.value)}
                required
              />
              <textarea
                className="record-textarea"
                rows={2}
                placeholder="Rationale & alternatives considered (optional)…"
                value={decReasoning}
                onChange={(e) => setDecReasoning(e.target.value)}
              />
              <select
                className="record-select"
                value={decStatus}
                onChange={(e) => setDecStatus(e.target.value)}
              >
                <option value="active">Active (Confirmed)</option>
                <option value="candidate">Candidate (Evaluating)</option>
                <option value="superseded">Superseded</option>
              </select>
              <div className="quick-modal-actions">
                <button type="button" className="btn-secondary" onClick={onClose}>
                  Cancel
                </button>
                <button type="submit" className="btn-primary" disabled={!decTitle.trim() || !decText.trim()}>
                  Save Decision
                </button>
              </div>
            </form>
          )}

          {/* Blocker */}
          {activeTab === 'blocker' && (
            <form onSubmit={submitBlocker} className="quick-tab-pane">
              <h3>Log Active Blocker</h3>
              <p className="spec-desc-sub">Flag an impediment that requires unblocking.</p>
              <textarea
                className="record-textarea"
                rows={3}
                placeholder="Describe what is blocking development…"
                value={blkDesc}
                onChange={(e) => setBlkDesc(e.target.value)}
                required
              />
              <input
                className="record-input"
                placeholder="Resolution needed / Action item…"
                value={blkResolution}
                onChange={(e) => setBlkResolution(e.target.value)}
              />
              <div className="quick-modal-actions">
                <button type="button" className="btn-secondary" onClick={onClose}>
                  Cancel
                </button>
                <button type="submit" className="btn-primary" disabled={!blkDesc.trim()}>
                  Record Blocker
                </button>
              </div>
            </form>
          )}

          {/* Task */}
          {activeTab === 'task' && (
            <form onSubmit={submitTask} className="quick-tab-pane">
              <h3>Add Action Item to Stage</h3>
              <p className="spec-desc-sub">Add a concrete task to your development roadmap.</p>
              <label className="field-label">
                <span>Target Stage:</span>
                <select
                  className="record-select"
                  value={selectedStageId}
                  onChange={(e) => setSelectedStageId(e.target.value)}
                >
                  {(currentProject?.stages || []).map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.milestone || 'Stage'})
                    </option>
                  ))}
                </select>
              </label>
              <input
                className="record-input"
                placeholder="Task description…"
                value={taskTitle}
                onChange={(e) => setTaskTitle(e.target.value)}
                required
              />
              <div className="quick-modal-actions">
                <button type="button" className="btn-secondary" onClick={onClose}>
                  Cancel
                </button>
                <button type="submit" className="btn-primary" disabled={!taskTitle.trim() || !selectedStageId}>
                  Add to Roadmap
                </button>
              </div>
            </form>
          )}

          {/* Reminder */}
          {activeTab === 'reminder' && currentProject?.isPrototype && <ReminderPanel project={currentProject} onChange={onFollowupChange} onOpenTask={id => { onOpenTask(id); onClose() }}/>}
        </div>
      </div>
    </div>
  )
}
