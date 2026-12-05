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
  onCreateStageWithTask,
  analysisError,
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
  const stages = currentProject?.stages || []
  const [selectedStageId, setSelectedStageId] = useState(stages[0]?.id || '')
  const [taskTitle, setTaskTitle] = useState('')
  const [localError, setLocalError] = useState('')

  useEffect(() => {
    if (!stages.length) {
      if (selectedStageId) setSelectedStageId('')
    } else if (!stages.some(s => s.id === selectedStageId)) {
      setSelectedStageId(stages[0].id)
    }
  }, [stages, selectedStageId])

  async function submitDecision(e) {
    e.preventDefault()
    if (!decTitle.trim() || !decText.trim()) return
    setLocalError('')
    const ok = await handleCreateDecision({
      title: decTitle.trim(),
      decision: decText.trim(),
      reasoning: decReasoning.trim(),
      status: decStatus,
    })
    if (ok !== false) onClose()
    else setLocalError('Could not save decision. Please try again.')
  }

  async function submitBlocker(e) {
    e.preventDefault()
    if (!blkDesc.trim()) return
    setLocalError('')
    const ok = await handleCreateBlocker({
      description: blkDesc.trim(),
      resolution_needed: blkResolution.trim(),
    })
    if (ok !== false) onClose()
    else setLocalError('Could not record blocker. Please try again.')
  }

  async function submitTask(e) {
    e.preventDefault()
    if (!taskTitle.trim()) return
    setLocalError('')
    const ok = selectedStageId
      ? await addTaskToStage(selectedStageId, taskTitle.trim())
      : await onCreateStageWithTask?.(taskTitle.trim())
    if (ok !== false) onClose()
    else setLocalError('Could not add task to roadmap. Please try again.')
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
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
              </svg>
              <span>AI Update</span>
            </button>
            <button
              type="button"
              className={`quick-tab-btn ${activeTab === 'decision' ? 'active' : ''}`}
              onClick={() => setActiveTab('decision')}
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="m16 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z" />
                <path d="m2 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z" />
                <path d="M7 21h10" />
                <path d="M12 3v18" />
                <path d="M3 7h2c2 0 5-1 7-2 2 1 5 2 7 2h2" />
              </svg>
              <span>Decision</span>
            </button>
            <button
              type="button"
              className={`quick-tab-btn ${activeTab === 'blocker' ? 'active' : ''}`}
              onClick={() => setActiveTab('blocker')}
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z" />
                <path d="M12 9v4" />
                <path d="M12 17h.01" />
              </svg>
              <span>Blocker</span>
            </button>
            <button
              type="button"
              className={`quick-tab-btn ${activeTab === 'task' ? 'active' : ''}`}
              onClick={() => setActiveTab('task')}
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M9 11l3 3L22 4" />
                <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
              </svg>
              <span>Task</span>
            </button>
            {currentProject?.isPrototype && (
              <button
                type="button"
                className={`quick-tab-btn ${activeTab === 'reminder' ? 'active' : ''}`}
                onClick={() => setActiveTab('reminder')}
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
                  <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
                </svg>
                <span>Reminder</span>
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
              {(localError || analysisError) && <p role="alert">{localError || analysisError}</p>}
              <div className="quick-modal-actions">
                <button type="button" className="btn-secondary" onClick={onClose} disabled={isAnalyzing}>
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn-primary"
                  disabled={isAnalyzing || !dailyUpdate.trim()}
                  onClick={async () => {
                    setLocalError('')
                    const ok = await handleSendUpdate(dailyUpdate)
                    if (ok) onClose()
                    else setLocalError('Could not draft update proposal. Check your message or try again.')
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
              {stages.length > 0 ? (
                <label className="field-label">
                  <span>Target Stage:</span>
                  <select
                    className="record-select"
                    value={selectedStageId}
                    onChange={(e) => setSelectedStageId(e.target.value)}
                  >
                    {stages.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({s.milestone || 'Stage'})
                      </option>
                    ))}
                  </select>
                </label>
              ) : (
                <p className="prototype-clock">No stages exist yet — submitting will create Stage 1 automatically with this task.</p>
              )}
              <input
                className="record-input"
                placeholder="Task description…"
                value={taskTitle}
                onChange={(e) => setTaskTitle(e.target.value)}
                required
              />
              {localError && <p role="alert">{localError}</p>}
              <div className="quick-modal-actions">
                <button type="button" className="btn-secondary" onClick={onClose}>
                  Cancel
                </button>
                <button type="submit" className="btn-primary" disabled={!taskTitle.trim()}>
                  {stages.length > 0 ? 'Add to Roadmap' : 'Create Stage & Add Task'}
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
