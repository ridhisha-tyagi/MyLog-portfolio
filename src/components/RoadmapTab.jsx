import { useEffect, useRef, useState } from 'react'
import { taskEvidence } from '../prototype/continuity'
import TaskDetail from './TaskDetail'
import GuardedForm from './GuardedForm'
import { generateReleaseChangelog } from '../utils/artifactGenerators'
import { projectTasks, WORK_STATES, isOverdue, SAMPLE_DATE } from '../prototype/workspace'

const values = event => Object.fromEntries(new FormData(event.currentTarget))

function BufferedTextInput({ value, onCommit, className, placeholder, title, ariaLabel }) {
  const [draft, setDraft] = useState(value || '')
  useEffect(() => { setDraft(value || '') }, [value])
  function commit() {
    const trimmed = draft.trim()
    if (!trimmed) {
      setDraft(value || '')
      return
    }
    if (trimmed !== (value || '').trim()) onCommit(trimmed)
  }
  return (
    <input
      className={className}
      value={draft}
      aria-label={ariaLabel}
      placeholder={placeholder}
      title={title}
      onChange={e => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={e => {
        if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur() }
        else if (e.key === 'Escape') { setDraft(value || ''); e.currentTarget.blur() }
      }}
    />
  )
}

export default function RoadmapTab({
  plan,
  completedCount,
  totalCount,
  progressPercent,
  updateStage,
  addStage,
  deleteStage,
  toggleTaskComplete,
  updateTaskTitle,
  addTaskToStage,
  deleteTask,
  handleUpdateMilestone,
  newTaskInputs,
  setNewTaskInputs,
  setCurrentProject,
  sampleProject,
  workspaceProject,
  selectedTaskId,
  onSelectTask,
  onSaveTask,
  onNavigate,
  onFollowupChange,
  onExportUsed,
  focusSection,
  focusSeq,
  sampleNotice,
}) {
  const [viewMode, setViewMode] = useState('roadmap') // roadmap | board | focus | bugs | shipped
  const [taskFilter, setTaskFilter] = useState('all')
  const [searchText, setSearchText] = useState('')
  const [priorityFilter, setPriorityFilter] = useState('all')
  const [tagFilter, setTagFilter] = useState('all')
  const [assigneeFilter, setAssigneeFilter] = useState('all')

  const [showTeamPanel, setShowTeamPanel] = useState(false)
  const [memberName, setMemberName] = useState('')
  const [memberRole, setMemberRole] = useState('')
  const [teamBusy, setTeamBusy] = useState(false)
  const [teamError, setTeamError] = useState('')

  const [bulkMode, setBulkMode] = useState(false)
  const [selectedIds, setSelectedIds] = useState([])
  const [bulkBusy, setBulkBusy] = useState(false)
  const [dragTaskId, setDragTaskId] = useState(null)

  const [bugEditing, setBugEditing] = useState(null)
  const [bugBusy, setBugBusy] = useState(false)
  const [actionMessage, setActionMessage] = useState('')
  const [actionError, setActionError] = useState('')
  const [confirmDelete, setConfirmDelete] = useState(null) // { kind: 'stage' | 'task', key: number | string }

  const quickAddRef = useRef(null)
  const project = workspaceProject || sampleProject
  const tasks = project ? projectTasks(project) : []
  const selectedTask = tasks.find(task => task.id === selectedTaskId)
  const members = project?.members || [{ id: 'member-owner', name: 'You (Owner)', role: 'Builder' }]
  const allTags = [...new Set(tasks.flatMap(t => t.tags || []))].sort()
  const bugs = project?.bugs || []
  const openBugsCount = bugs.filter(b => b.status !== 'closed').length

  useEffect(() => {
    if (!sampleProject) return
    function onKeyDown(event) {
      const target = event.target
      const tag = target?.tagName?.toLowerCase()
      if (event.metaKey || event.ctrlKey || event.altKey) return
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable) return
      if (document.querySelector('dialog[open]')) return
      const key = event.key.toLowerCase()
      if (key === 'c') {
        event.preventDefault()
        setViewMode('roadmap')
        setTimeout(() => quickAddRef.current?.focus(), 20)
      } else if (key === '1') setViewMode('roadmap')
      else if (key === '2') setViewMode('board')
      else if (key === '3') setViewMode('focus')
      else if (key === '4') setViewMode('bugs')
      else if (key === '5') setViewMode('shipped')
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [sampleProject])

  useEffect(() => {
    if (focusSection === 'plan-bugs-queue') setViewMode('bugs')
    else if (focusSection === 'plan-board') setViewMode('board')
    else if (focusSection === 'plan-focus') setViewMode('focus')
    else if (focusSection === 'plan-shipped') setViewMode('shipped')
  }, [focusSection, focusSeq])

  useEffect(() => {
    if (
      viewMode === 'bugs' &&
      project?.id === 'sim-product' &&
      !(project.tour_signals || []).includes('inspected_bugs')
    ) {
      onFollowupChange?.('/tour', 'POST', { complete_signal: 'inspected_bugs' }).catch(() => {})
    }
  }, [viewMode, project?.id])

  function includeTask(task) {
    if (!sampleProject) return true
    if (taskFilter === 'archived') {
      if (!task.archived) return false
    } else {
      if (task.archived) return false
      if (taskFilter === 'overdue' && !isOverdue(task)) return false
      if (taskFilter === 'upcoming' && !(task.due_date && task.due_date >= SAMPLE_DATE && task.work_status !== 'accepted_done')) return false
      if (taskFilter === 'blocked' && task.work_status !== 'blocked') return false
    }
    if (priorityFilter !== 'all' && (task.priority || 'normal') !== priorityFilter) return false
    if (tagFilter !== 'all' && !(task.tags || []).includes(tagFilter)) return false
    if (assigneeFilter !== 'all') {
      if (assigneeFilter === '__unassigned' && task.assignee) return false
      if (assigneeFilter !== '__unassigned' && task.assignee !== assigneeFilter) return false
    }
    if (searchText.trim()) {
      const q = searchText.trim().toLowerCase()
      const hay = `${task.title || ''} ${task.description || ''} ${(task.tags || []).join(' ')} ${task.assignee || ''}`.toLowerCase()
      if (!hay.includes(q)) return false
    }
    return true
  }

  function clearFilters() {
    setTaskFilter('all')
    setSearchText('')
    setPriorityFilter('all')
    setTagFilter('all')
    setAssigneeFilter('all')
  }

  function toggleSelectTask(taskId) {
    setSelectedIds(prev => prev.includes(taskId) ? prev.filter(id => id !== taskId) : [...prev, taskId])
  }

  async function runFollowup(path, method, body, msg) {
    setActionError(''); setActionMessage('')
    try {
      await onFollowupChange(path, method, body)
      if (msg) setActionMessage(msg)
      return true
    } catch (err) {
      setActionError(err.message)
      return false
    }
  }

  async function handleBulk(action, value) {
    if (!selectedIds.length || bulkBusy) return
    setBulkBusy(true)
    const ok = await runFollowup('/tasks/bulk', 'POST', { task_ids: selectedIds, action, value }, `Updated ${selectedIds.length} task(s).`)
    if (ok) setSelectedIds([])
    setBulkBusy(false)
  }

  async function handleAddMember(event) {
    event.preventDefault()
    if (!memberName.trim() || teamBusy) return
    setTeamBusy(true); setTeamError('')
    try {
      await onFollowupChange('/members', 'POST', { name: memberName.trim(), role: memberRole.trim() || 'Collaborator' })
      setMemberName(''); setMemberRole('')
    } catch (err) {
      setTeamError(err.message)
    } finally {
      setTeamBusy(false)
    }
  }

  async function handleDropStatus(targetStatus) {
    if (!dragTaskId) return
    const taskId = dragTaskId
    setDragTaskId(null)
    const current = tasks.find(t => t.id === taskId)
    if (!current || current.work_status === targetStatus) return
    await onSaveTask(taskId, { work_status: targetStatus })
  }

  const visibleTasks = tasks.filter(includeTask)
  const focusTasks = visibleTasks.filter(t =>
    ['in_progress', 'blocked', 'reported_done'].includes(t.work_status) ||
    isOverdue(t) ||
    (t.priority === 'high' && t.work_status !== 'accepted_done')
  )
  const shippedTasks = tasks.filter(t => t.work_status === 'accepted_done' || t.completed)
  const unarchivedShippedIds = shippedTasks.filter(t => !t.archived).map(t => t.id)
  const closedBugs = bugs.filter(b => b.status === 'closed')
  const changelogMarkdown = sampleProject ? generateReleaseChangelog(sampleProject) : ''
  const hasActiveFilters = taskFilter !== 'all' || searchText.trim() || priorityFilter !== 'all' || tagFilter !== 'all' || assigneeFilter !== 'all'

  return (
    <div className="tab-pane roadmap-pane">
      {/* Roadmap Header */}
      <div className="roadmap-header">
        <div>
          <span className="spec-tag">PROGRESS TRACKER</span>
          <h2>Milestone Roadmap &amp; Execution Views</h2>
          <p className="spec-sub">
            Switch between milestone stages, status board, active focus, bug triage, and shipped release notes. Shortcuts: 1–5 switch views · C jumps to new task.
          </p>
        </div>
        <div className="roadmap-stats-cluster">
          <div className="roadmap-stat-card">
            <span className="stat-label">COMPLETED STAGES</span>
            <span className="stat-value">{completedCount} / {totalCount}</span>
          </div>
          <div className="roadmap-stat-card">
            <span className="stat-label">COMPLETION</span>
            <span className="stat-value highlight">{progressPercent}%</span>
          </div>
        </div>
      </div>

      {/* View Mode Switcher & Team/Filter Controls for Sample / Portfolio */}
      {sampleProject && (
        <>
          <div className="plan-view-toolbar">
            <nav className="workspace-subtabs no-bottom-margin" aria-label="Plan views">
              {[
                ['roadmap', `Roadmap (${plan.length})`],
                ['board', `Board (${visibleTasks.length})`],
                ['focus', `Focus (${focusTasks.length})`],
                ['bugs', `Bugs & Triage (${openBugsCount})`],
                ['shipped', `Shipped (${shippedTasks.length})`],
              ].map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  className={`workspace-subtab-btn ${viewMode === id ? 'active' : ''}`}
                  onClick={() => setViewMode(id)}
                >
                  {label}
                </button>
              ))}
            </nav>

            <div className="prototype-inline-actions">
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                aria-expanded={showTeamPanel}
                onClick={() => setShowTeamPanel(prev => !prev)}
              >
                Team ({members.length})
              </button>
              {['roadmap', 'board', 'focus'].includes(viewMode) && (
                <button
                  type="button"
                  className={`btn btn-sm ${bulkMode ? 'btn-primary' : 'btn-secondary'}`}
                  aria-pressed={bulkMode}
                  onClick={() => { setBulkMode(prev => !prev); setSelectedIds([]) }}
                >
                  {bulkMode ? 'Done selecting' : 'Bulk select'}
                </button>
              )}
            </div>
          </div>

          {/* Optional Small-Team Roster Panel */}
          {showTeamPanel && (
            <section className="prototype-panel" aria-label="Project team roster">
              <div className="prototype-section-head">
                <div>
                  <h3>Small-Team Roster ({members.length})</h3>
                  <p>Stay solo with just yourself, or add 2–5 teammates to assign tasks and @mention in comments.</p>
                </div>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => setShowTeamPanel(false)}>Close</button>
              </div>
              <div className="prototype-inline-actions">
                {members.map(m => (
                  <span key={m.id} className="plan-member-item">
                    <strong>{m.name}</strong> · {m.role}
                    {members.length > 1 && m.id !== 'member-owner' && (
                      <button
                        type="button"
                        className="plan-member-remove"
                        aria-label={`Remove ${m.name}`}
                        onClick={() => runFollowup(`/members/${m.id}`, 'DELETE', {}, `Removed ${m.name}.`)}
                      >
                        ×
                      </button>
                    )}
                  </span>
                ))}
              </div>
              <form className="plan-team-form" onSubmit={handleAddMember}>
                <input
                  placeholder="Teammate name (e.g. Alex)"
                  value={memberName}
                  onChange={e => setMemberName(e.target.value)}
                  disabled={teamBusy}
                  aria-label="Teammate name"
                />
                <input
                  placeholder="Role (e.g. Design, Backend)"
                  value={memberRole}
                  onChange={e => setMemberRole(e.target.value)}
                  disabled={teamBusy}
                  aria-label="Teammate role"
                />
                <button type="submit" className="btn btn-secondary btn-sm" disabled={teamBusy || !memberName.trim()}>
                  {teamBusy ? 'Adding…' : '+ Add teammate'}
                </button>
              </form>
              {teamError && <p role="alert">{teamError}</p>}
            </section>
          )}

          {/* Filter Bar for Roadmap / Board / Focus */}
          {['roadmap', 'board', 'focus'].includes(viewMode) && (
            <div className="plan-filter-bar">
              <input
                type="search"
                className="plan-search-input"
                placeholder="Filter tasks by title, tag, or owner…"
                aria-label="Filter roadmap tasks"
                value={searchText}
                onChange={e => setSearchText(e.target.value)}
              />
              <label className="prototype-filter">
                Show sample tasks
                <select value={taskFilter} onChange={e => setTaskFilter(e.target.value)}>
                  <option value="all">All tasks</option>
                  <option value="overdue">Overdue</option>
                  <option value="upcoming">Upcoming</option>
                  <option value="blocked">Blocked</option>
                  <option value="archived">Archived</option>
                </select>
              </label>
              <label className="prototype-filter">
                Priority
                <select value={priorityFilter} onChange={e => setPriorityFilter(e.target.value)}>
                  <option value="all">All priorities</option>
                  <option value="high">High</option>
                  <option value="normal">Normal</option>
                  <option value="low">Low</option>
                </select>
              </label>
              {allTags.length > 0 && (
                <label className="prototype-filter">
                  Tag
                  <select value={tagFilter} onChange={e => setTagFilter(e.target.value)}>
                    <option value="all">All tags</option>
                    {allTags.map(tag => <option key={tag} value={tag}>#{tag}</option>)}
                  </select>
                </label>
              )}
              {(members.length > 1 || tasks.some(t => t.assignee)) && (
                <label className="prototype-filter">
                  Assignee
                  <select value={assigneeFilter} onChange={e => setAssigneeFilter(e.target.value)}>
                    <option value="all">Anyone</option>
                    <option value="__unassigned">Unassigned</option>
                    {members.map(m => <option key={m.id} value={m.name}>{m.name}</option>)}
                  </select>
                </label>
              )}
              {hasActiveFilters && (
                <button type="button" className="btn btn-secondary btn-sm" onClick={clearFilters}>Clear filters</button>
              )}
            </div>
          )}

          {/* Bulk Action Bar */}
          {bulkMode && selectedIds.length > 0 && (
            <div className="prototype-panel plan-bulk-bar" role="region" aria-label="Bulk task actions">
              <strong>{selectedIds.length} selected</strong>
              <div className="prototype-inline-actions">
                <select aria-label="Bulk set status" defaultValue="" disabled={bulkBusy} onChange={e => { if (e.target.value) { handleBulk('status', e.target.value); e.target.value = '' } }}>
                  <option value="">Set status…</option>
                  {Object.entries(WORK_STATES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select>
                <select aria-label="Bulk set priority" defaultValue="" disabled={bulkBusy} onChange={e => { if (e.target.value) { handleBulk('priority', e.target.value); e.target.value = '' } }}>
                  <option value="">Set priority…</option>
                  <option value="high">High</option>
                  <option value="normal">Normal</option>
                  <option value="low">Low</option>
                </select>
                {members.length > 1 && (
                  <select aria-label="Bulk assign" defaultValue="" disabled={bulkBusy} onChange={e => { if (e.target.value !== '') { handleBulk('assignee', e.target.value === '__none' ? '' : e.target.value); e.target.value = '' } }}>
                    <option value="">Assign to…</option>
                    <option value="__none">Unassigned</option>
                    {members.map(m => <option key={m.id} value={m.name}>{m.name}</option>)}
                  </select>
                )}
                {plan.length > 1 && (
                  <select aria-label="Bulk move stage" defaultValue="" disabled={bulkBusy} onChange={e => { if (e.target.value) { handleBulk('move_stage', e.target.value); e.target.value = '' } }}>
                    <option value="">Move to stage…</option>
                    {plan.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                  </select>
                )}
                <button type="button" className="btn btn-secondary btn-sm" disabled={bulkBusy} onClick={() => handleBulk(taskFilter === 'archived' ? 'unarchive' : 'archive', true)}>
                  {taskFilter === 'archived' ? 'Unarchive' : 'Archive'}
                </button>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => setSelectedIds([])}>Clear</button>
              </div>
            </div>
          )}

          <p className="prototype-clock">Sample date: {SAMPLE_DATE} · Stage completion requires owner-accepted tasks, separate from test results.</p>
          {selectedTask && !includeTask(selectedTask) && <p className="prototype-clock">The selected task remains open outside the current filter.</p>}
          {['roadmap', 'board', 'focus'].includes(viewMode) && !visibleTasks.length && (
            <div className="prototype-panel">
              <p>No sample tasks match the current filter.</p>
              {hasActiveFilters && <button type="button" className="btn btn-secondary btn-sm" onClick={clearFilters}>Reset filters</button>}
            </div>
          )}
        </>
      )}

      <p role="status">{actionMessage || sampleNotice}</p>
      {actionError && <p role="alert">{actionError}</p>}

      {selectedTask && (
        <TaskDetail
          key={`${project.id}:${selectedTask.id}`}
          task={selectedTask}
          tasks={tasks}
          project={project}
          onSave={onSaveTask}
          onClose={() => onSelectTask(null)}
          onNavigate={onNavigate}
          onFollowupChange={onFollowupChange}
          onExportUsed={onExportUsed}
          onOpenTask={onSelectTask}
        />
      )}

      {(!sampleProject || viewMode === 'roadmap') && (
        <div className="roadmap-overall-bar" role="progressbar" aria-valuenow={progressPercent} aria-valuemin="0" aria-valuemax="100">
          <div className="roadmap-bar-fill" style={{ width: `${progressPercent}%` }}></div>
        </div>
      )}

      {/* VIEW 1: MILESTONE ROADMAP */}
      {(!sampleProject || viewMode === 'roadmap') && (
        <>
          <div className="map-trail">
            {plan.map((stage, index) => {
              const isMarked = stage.complete
              const isNext = !isMarked && (index === 0 || plan[index - 1]?.complete)
              const stageTasks = ((stage.tasks && stage.tasks.length > 0)
                ? stage.tasks
                : (stage.milestones || []).flatMap((m) => m.tasks || [])
              ).filter(task => !sampleProject || includeTask(task))

              return (
                <div
                  key={stage.id || index}
                  className={`map-node ${isMarked ? 'is-marked' : ''} ${isNext ? 'is-active-target' : ''}`}
                >
                  <div className="waypoint-column">
                    <button
                      type="button"
                      className={`waypoint-node ${isMarked ? 'marked' : ''} ${isNext ? 'target' : ''}`}
                      onClick={() => updateStage(index, 'complete', !stage.complete)}
                      title={isMarked ? 'Marked complete (click to reopen)' : 'Click to mark stage complete'}
                      aria-label={`Mark stage: ${stage.name}`}
                    >
                      {isMarked ? (
                        <span className="node-check">✓</span>
                      ) : isNext ? (
                        <span className="node-inner" />
                      ) : (
                        <span className="node-num">{index + 1}</span>
                      )}
                      {isNext && <span className="node-pulse" aria-hidden="true" />}
                    </button>
                    {index < plan.length - 1 && (
                      <div
                        className={`trail-line ${
                          isMarked && plan[index + 1]?.complete ? 'line-cleared' : isMarked ? 'line-half' : ''
                        }`}
                      />
                    )}
                  </div>

                  <div className="waypoint-card">
                    <div className="waypoint-card-header">
                      <div className="waypoint-header-left">
                        <span className="stage-index-badge">STAGE {String(index + 1).padStart(2, '0')}</span>
                        <span className={`status-text-kicker ${isMarked ? 'marked' : isNext ? 'active' : 'pending'}`}>
                          {isMarked ? '● Completed' : isNext ? '● Current Focus' : '○ Upcoming'}
                        </span>
                      </div>
                      <div className="waypoint-header-actions">
                        {sampleProject && plan.length > 1 && (
                          <>
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              disabled={index === 0}
                              aria-label={`Move stage ${stage.name} up`}
                              onClick={() => runFollowup(`/stages/${stage.id}/reorder`, 'POST', { direction: 'up' })}
                            >
                              ↑
                            </button>
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              disabled={index === plan.length - 1}
                              aria-label={`Move stage ${stage.name} down`}
                              onClick={() => runFollowup(`/stages/${stage.id}/reorder`, 'POST', { direction: 'down' })}
                            >
                              ↓
                            </button>
                          </>
                        )}
                        <button
                          type="button"
                          className={`mark-toggle-btn ${isMarked ? 'marked' : ''}`}
                          onClick={() => updateStage(index, 'complete', !stage.complete)}
                        >
                          {isMarked ? '✓ Completed' : 'Mark Stage Done'}
                        </button>
                        {plan.length > 1 && (
                          confirmDelete?.kind === 'stage' && confirmDelete.key === stage.id ? (
                            <span className="prototype-inline-actions">
                              <button type="button" className="btn btn-danger btn-sm" onClick={() => { deleteStage(index); setConfirmDelete(null) }}>Confirm delete</button>
                              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setConfirmDelete(null)}>Cancel</button>
                            </span>
                          ) : (
                            <button
                              type="button"
                              className="stage-delete-btn"
                              onClick={() => setConfirmDelete({ kind: 'stage', key: stage.id })}
                              title="Delete stage from plan"
                              aria-label={`Delete stage ${stage.name}`}
                            >
                              ×
                            </button>
                          )
                        )}
                      </div>
                    </div>

                    <div className="waypoint-card-content">
                      <div className="stage-title-wrap">
                        <BufferedTextInput
                          ariaLabel="Stage name"
                          className="editable-text stage-title"
                          value={stage.name}
                          onCommit={(val) => updateStage(index, 'name', val)}
                          placeholder="Stage name"
                        />
                      </div>

                      {stage.milestones && stage.milestones.length > 0 && (
                        <div className="milestone-pill-row">
                          <span className="milestone-icon" aria-hidden="true">◈</span>
                          <span className="milestone-label">Milestone:</span>
                          <input
                            aria-label="Milestone name"
                            className="editable-text milestone-input"
                            value={stage.milestones[0].name || ''}
                            onChange={(e) => {
                              const val = e.target.value
                              setCurrentProject((prev) => {
                                if (!prev) return prev
                                const updatedStages = prev.stages.map((s, idx) => {
                                  if (idx !== index) return s
                                  const ms = (s.milestones || []).map((m, mIdx) => (mIdx === 0 ? { ...m, name: val } : m))
                                  return { ...s, milestones: ms, milestone: val }
                                })
                                return { ...prev, stages: updatedStages }
                              })
                            }}
                            onBlur={(e) => {
                              if (stage.milestones[0]?.id) {
                                handleUpdateMilestone(stage.milestones[0].id, e.target.value)
                              }
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') e.currentTarget.blur()
                            }}
                            placeholder="Milestone name"
                            title="Click to edit milestone name"
                          />
                        </div>
                      )}

                      <div className="waypoint-tasks-container">
                        {stageTasks.map((task, taskIdx) => {
                          const isAccepted = sampleProject ? task.work_status === 'accepted_done' : Boolean(task.completed)
                          return (
                            <div key={task.id} className={`modern-task-row ${sampleProject ? 'prototype-task-row' : ''}`}>
                              {sampleProject && bulkMode && (
                                <input
                                  type="checkbox"
                                  checked={selectedIds.includes(task.id)}
                                  onChange={() => toggleSelectTask(task.id)}
                                  aria-label={`Select task ${task.title}`}
                                />
                              )}
                              {sampleProject ? (
                                <>
                                  <input
                                    type="checkbox"
                                    className="task-checkbox"
                                    checked={isAccepted}
                                    onChange={() => toggleTaskComplete(index, task.id, !isAccepted)}
                                    aria-label={`Accept task ${task.title} complete`}
                                    title={isAccepted ? 'Owner accepted complete (click to reopen)' : 'Accept task complete'}
                                  />
                                  <BufferedTextInput
                                    className={`editable-text task-input ${isAccepted ? 'task-done' : ''}`}
                                    value={task.title}
                                    ariaLabel={`Task title: ${task.title}`}
                                    onCommit={(val) => updateTaskTitle(task.id, val)}
                                    placeholder="Task description…"
                                  />
                                </>
                              ) : (
                                <span className={`task-input ${task.completed ? 'task-done' : ''}`}>{task.title}</span>
                              )}
                              {!sampleProject && <span>{task.completed ? 'Complete' : 'Open'}</span>}
                              {sampleProject && stageTasks.length > 1 && (
                                <span className="prototype-inline-actions">
                                  <button type="button" className="btn btn-secondary" disabled={taskIdx === 0} aria-label={`Move ${task.title} up`} onClick={() => runFollowup(`/tasks/${task.id}/move`, 'POST', { direction: 'up' })}>↑</button>
                                  <button type="button" className="btn btn-secondary" disabled={taskIdx === stageTasks.length - 1} aria-label={`Move ${task.title} down`} onClick={() => runFollowup(`/tasks/${task.id}/move`, 'POST', { direction: 'down' })}>↓</button>
                                </span>
                              )}
                              <button type="button" className="btn btn-secondary" aria-label={`Details: ${task.title}`} onClick={() => onSelectTask(task.id)}>Details →</button>
                              {confirmDelete?.kind === 'task' && confirmDelete.key === task.id ? (
                                <span className="prototype-inline-actions">
                                  <button type="button" className="btn btn-danger" onClick={() => { deleteTask(task.id); setConfirmDelete(null) }}>Delete</button>
                                  <button type="button" className="btn btn-secondary" onClick={() => setConfirmDelete(null)}>Keep</button>
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  className="task-delete-btn"
                                  onClick={() => setConfirmDelete({ kind: 'task', key: task.id })}
                                  title="Delete task"
                                  aria-label={`Delete task ${task.title}`}
                                >
                                  ×
                                </button>
                              )}
                              {sampleProject && (
                                <div className="prototype-task-labels">
                                  <span>{WORK_STATES[task.work_status] || 'Not started'}</span>
                                  <span>Priority: {task.priority || 'normal'}</span>
                                  {task.estimate && <span>Effort: {task.estimate}</span>}
                                  {task.assignee && <span>Owner: {task.assignee}</span>}
                                  {task.tags?.length > 0 && <span>{task.tags.map(t => `#${t}`).join(' ')}</span>}
                                  <span>{task.due_date ? `${task.due_date}${isOverdue(task) ? ' · overdue' : ''}` : 'No due date'}</span>
                                  <span>Sample evidence: {taskEvidence(sampleProject, task.id).label}</span>
                                  {(task.comments?.length > 0 || task.attachments?.length > 0) && (
                                    <span>
                                      {task.comments?.length ? `${task.comments.length} comment(s)` : ''}
                                      {task.comments?.length && task.attachments?.length ? ' · ' : ''}
                                      {task.attachments?.length ? `${task.attachments.length} attachment(s)` : ''}
                                    </span>
                                  )}
                                </div>
                              )}
                            </div>
                          )
                        })}

                        <div className="task-quick-add-row">
                          <input
                            ref={index === 0 ? quickAddRef : undefined}
                            type="text"
                            className="task-quick-add-input"
                            placeholder="+ Add task to this stage…"
                            value={newTaskInputs[stage.id] || ''}
                            onChange={(e) => setNewTaskInputs({ ...newTaskInputs, [stage.id]: e.target.value })}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault()
                                addTaskToStage(stage.id)
                              }
                            }}
                          />
                          {newTaskInputs[stage.id]?.trim() && (
                            <button
                              type="button"
                              className="task-quick-add-btn"
                              onClick={() => addTaskToStage(stage.id)}
                            >
                              Add
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>

          <div className="map-add-stage-row">
            <button
              type="button"
              className="add-stage-btn"
              onClick={addStage}
            >
              <span className="add-plus-icon">+</span>
              <span>Add Stage to Roadmap</span>
            </button>
          </div>
        </>
      )}

      {/* VIEW 2: KANBAN STATUS BOARD */}
      {sampleProject && viewMode === 'board' && (
        <section id="plan-board" className="kanban-board-grid" aria-label="Task status board">
          {Object.entries(WORK_STATES).map(([statusKey, statusLabel]) => {
            const colTasks = visibleTasks.filter(t => (t.work_status || 'planned') === statusKey)
            return (
              <div
                key={statusKey}
                className="kanban-column"
                onDragOver={e => e.preventDefault()}
                onDrop={() => handleDropStatus(statusKey)}
              >
                <div className="kanban-column-head">
                  <h3>{statusLabel}</h3>
                  <span className="kanban-count">{colTasks.length}</span>
                </div>
                <div className="kanban-column-cards">
                  {colTasks.length ? colTasks.map(task => (
                    <article
                      key={task.id}
                      className="kanban-card"
                      draggable
                      onDragStart={() => setDragTaskId(task.id)}
                      onDragEnd={() => setDragTaskId(null)}
                    >
                      <div className="kanban-card-top">
                        {bulkMode && (
                          <input
                            type="checkbox"
                            checked={selectedIds.includes(task.id)}
                            onChange={() => toggleSelectTask(task.id)}
                            aria-label={`Select task ${task.title}`}
                          />
                        )}
                        <strong>{task.title}</strong>
                      </div>
                      <p className="kanban-card-meta">
                        <span>{task.priority || 'normal'}</span>
                        {task.estimate && <> · <span>{task.estimate}</span></>}
                        {task.assignee && <> · <span>{task.assignee}</span></>}
                        {task.due_date && <> · <span>{task.due_date}{isOverdue(task) ? ' overdue' : ''}</span></>}
                        {task.tags?.length > 0 && <> · <span>{task.tags.map(t => `#${t}`).join(' ')}</span></>}
                      </p>
                      <div className="kanban-card-actions">
                        <select
                          aria-label={`Change status for ${task.title}`}
                          value={task.work_status || 'planned'}
                          onChange={e => onSaveTask(task.id, { work_status: e.target.value })}
                        >
                          {Object.entries(WORK_STATES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                        </select>
                        <button type="button" className="btn btn-secondary btn-sm" onClick={() => onSelectTask(task.id)}>Details →</button>
                      </div>
                    </article>
                  )) : (
                    <p className="prototype-clock">Drop a task here or move via status selector.</p>
                  )}
                </div>
              </div>
            )
          })}
        </section>
      )}

      {/* VIEW 3: NOW / FOCUS */}
      {sampleProject && viewMode === 'focus' && (
        <section id="plan-focus" className="prototype-panel" aria-label="Active focus queue">
          <div className="prototype-section-head">
            <div>
              <span className="spec-tag">ACTIVE FOCUS</span>
              <h3>In-flight, blocked, overdue &amp; high-priority work ({focusTasks.length})</h3>
              <p>Everything needing attention now without scrolling across future milestone stages.</p>
            </div>
          </div>
          {focusTasks.length ? (
            <div className="prototype-record-list">
              {focusTasks.map(task => (
                <article key={task.id} className="prototype-record">
                  <div className="prototype-section-head">
                    <div className="prototype-inline-actions">
                      {bulkMode && (
                        <input
                          type="checkbox"
                          checked={selectedIds.includes(task.id)}
                          onChange={() => toggleSelectTask(task.id)}
                          aria-label={`Select task ${task.title}`}
                        />
                      )}
                      <h4>{task.title}</h4>
                    </div>
                    <div className="prototype-inline-actions">
                      <select
                        aria-label={`Status for ${task.title}`}
                        value={task.work_status || 'planned'}
                        onChange={e => onSaveTask(task.id, { work_status: e.target.value })}
                      >
                        {Object.entries(WORK_STATES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                      </select>
                      <button type="button" className="btn btn-secondary btn-sm" onClick={() => onSelectTask(task.id)}>Details →</button>
                    </div>
                  </div>
                  <p className="prototype-clock">
                    {WORK_STATES[task.work_status] || 'Not started'} · {task.priority || 'normal'} priority
                    {task.estimate ? ` · ${task.estimate}` : ''}
                    {task.assignee ? ` · ${task.assignee}` : ''}
                    {task.due_date ? ` · Due ${task.due_date}${isOverdue(task) ? ' (overdue)' : ''}` : ''}
                    {task.tags?.length ? ` · ${task.tags.map(t => `#${t}`).join(' ')}` : ''}
                  </p>
                </article>
              ))}
            </div>
          ) : (
            <p className="prototype-clock">Nothing urgent or in-progress right now. Pick a task in Roadmap or Board to start.</p>
          )}
        </section>
      )}

      {/* VIEW 4: BUGS & TRIAGE */}
      {sampleProject && viewMode === 'bugs' && (
        <section id="plan-bugs-queue" className="prototype-panel prototype-followup" aria-label="Bug triage queue">
          <div className="prototype-section-head">
            <div>
              <span className="spec-tag">BUGS &amp; REGRESSIONS</span>
              <h3>Bug Triage Queue ({bugs.length})</h3>
              <p>Track defects with reproducible steps, update fix status, or promote any bug directly into an actionable roadmap task.</p>
            </div>
          </div>

          <GuardedForm
            className="prototype-form prototype-record"
            key={bugEditing?.id || 'new-bug-triage'}
            onSubmit={async event => {
              event.preventDefault()
              setBugBusy(true)
              const ok = await runFollowup(
                bugEditing ? `/bugs/${bugEditing.id}` : '/bugs',
                bugEditing ? 'PATCH' : 'POST',
                values(event),
                bugEditing ? 'Bug updated.' : 'Bug logged in triage queue.'
              )
              setBugBusy(false)
              if (ok) { setBugEditing(null); return true }
              return false
            }}
          >
            <h4>{bugEditing ? `Edit bug: ${bugEditing.title}` : 'Log new bug report'}</h4>
            <div className="prototype-form-grid">
              <label>Bug title<input name="title" required defaultValue={bugEditing?.title || ''} /></label>
              <label>Related task (optional)
                <select name="task_id" defaultValue={bugEditing?.task_id ?? tasks[0]?.id ?? ''}>
                  <option value="">Not linked yet</option>
                  {tasks.map(task => <option key={task.id} value={task.id}>{task.title}</option>)}
                </select>
              </label>
              <label>Severity
                <select name="severity" defaultValue={bugEditing?.severity || 'normal'}>
                  <option value="low">Low</option>
                  <option value="normal">Normal</option>
                  <option value="high">High</option>
                </select>
              </label>
              <label>Status
                <select name="status" defaultValue={bugEditing?.status || 'open'}>
                  <option value="open">Open</option>
                  <option value="fix_reported">Fix reported</option>
                  <option value="closed">Closed by owner</option>
                </select>
              </label>
            </div>
            <div className="prototype-form-grid">
              <label>Steps to reproduce<textarea name="steps" rows={2} required defaultValue={bugEditing?.steps || ''} /></label>
              <label>Expected result<textarea name="expected" rows={2} required defaultValue={bugEditing?.expected || ''} /></label>
              <label>Actual result<textarea name="actual" rows={2} required defaultValue={bugEditing?.actual || ''} /></label>
            </div>
            <div className="prototype-inline-actions">
              <button type="submit" className="btn btn-primary" disabled={bugBusy}>{bugBusy ? 'Saving…' : bugEditing ? 'Save bug edits' : 'Log bug'}</button>
              {bugEditing && <button type="button" className="btn btn-secondary" onClick={() => setBugEditing(null)}>Cancel edit</button>}
            </div>
          </GuardedForm>

          {bugs.length ? (
            <div className="prototype-record-list">
              {bugs.map(bug => {
                const linkedTask = bug.task_id ? tasks.find(t => t.id === bug.task_id) : null
                return (
                <article className="prototype-record" key={bug.id}>
                  <div className="prototype-section-head">
                    <div>
                      <h4>{bug.title}</h4>
                      <span className="prototype-clock">Severity: {bug.severity} · Status: {bug.status.replace('_', ' ')}{linkedTask ? ` · Linked task: ${linkedTask.title}` : ''}</span>
                    </div>
                    <div className="prototype-inline-actions">
                      <select
                        aria-label={`Bug status for ${bug.title}`}
                        value={bug.status}
                        onChange={e => runFollowup(`/bugs/${bug.id}`, 'PATCH', { ...bug, status: e.target.value }, `Marked "${bug.title}" ${e.target.value}.`)}
                      >
                        <option value="open">Open</option>
                        <option value="fix_reported">Fix reported</option>
                        <option value="closed">Closed</option>
                      </select>
                      <button type="button" className="btn btn-secondary btn-sm" onClick={() => setBugEditing(bug)}>Edit</button>
                      {linkedTask ? (
                        <button type="button" className="btn btn-primary btn-sm" onClick={() => onSelectTask(linkedTask.id)}>
                          Open linked task →
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          onClick={() => runFollowup(`/bugs/${bug.id}/promote`, 'POST', {}, `Promoted "${bug.title}" to a roadmap task.`)}
                        >
                          Promote to task →
                        </button>
                      )}
                    </div>
                  </div>
                  <p><strong>Reproduce:</strong> {bug.steps}</p>
                  <p><strong>Expected:</strong> {bug.expected} · <strong>Actual:</strong> {bug.actual}</p>
                </article>
                )
              })}
            </div>
          ) : (
            <p className="prototype-clock">No bugs logged in this workspace yet.</p>
          )}
        </section>
      )}

      {/* VIEW 5: SHIPPED & RELEASE CHANGELOG */}
      {sampleProject && viewMode === 'shipped' && (
        <section id="plan-shipped" className="prototype-panel prototype-followup" aria-label="Shipped work and changelog">
          <div className="prototype-section-head">
            <div>
              <span className="spec-tag">RELEASE SUMMARY</span>
              <h3>Shipped Work &amp; Release Notes</h3>
              <p>Owner-accepted tasks, closed bugs, and active ADRs compiled into clean release notes.</p>
            </div>
            <div className="prototype-inline-actions">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={async () => {
                  try { await navigator.clipboard.writeText(changelogMarkdown); setActionMessage('Release changelog copied to clipboard.'); onExportUsed?.('changelog') }
                  catch { setActionMessage('Copy unavailable — use the Markdown preview below.') }
                }}
              >
                Copy changelog Markdown
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  const blob = new Blob([changelogMarkdown], { type: 'text/markdown;charset=utf-8' })
                  const url = URL.createObjectURL(blob)
                  const link = document.createElement('a')
                  link.href = url
                  link.download = 'CHANGELOG.md'
                  document.body.appendChild(link)
                  link.click()
                  link.remove()
                  setTimeout(() => URL.revokeObjectURL(url), 1000)
                  onExportUsed?.('changelog')
                }}
              >
                Download CHANGELOG.md
              </button>
              {unarchivedShippedIds.length > 0 && (
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => runFollowup('/tasks/bulk', 'POST', { task_ids: unarchivedShippedIds, action: 'archive' }, `Archived ${unarchivedShippedIds.length} accepted task(s) from active views.`)}
                >
                  Archive accepted ({unarchivedShippedIds.length})
                </button>
              )}
            </div>
          </div>

          <div className="prototype-overview-grid">
            <article className="prototype-record">
              <h4>Accepted Tasks ({shippedTasks.length})</h4>
              {shippedTasks.length ? (
                <ul>
                  {shippedTasks.map(t => (
                    <li key={t.id}>
                      <button type="button" className="landing-footer-link" onClick={() => onSelectTask(t.id)}>{t.title}</button>
                      {t.archived && <span className="prototype-clock"> · archived</span>}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="prototype-clock">Mark tasks Accepted complete after reviewing verification evidence to include them here.</p>
              )}
            </article>
            <article className="prototype-record">
              <h4>Closed Bugs ({closedBugs.length})</h4>
              {closedBugs.length ? (
                <ul>{closedBugs.map(b => <li key={b.id}>{b.title} ({b.severity})</li>)}</ul>
              ) : (
                <p className="prototype-clock">No closed bugs yet.</p>
              )}
            </article>
          </div>

          <details open>
            <summary>Preview generated CHANGELOG.md</summary>
            <pre className="prototype-context-preview">{changelogMarkdown}</pre>
          </details>
        </section>
      )}
    </div>
  )
}
