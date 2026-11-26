import { useState } from 'react'
import { taskEvidence } from '../prototype/continuity'
import TaskDetail from './TaskDetail'
import { projectTasks, WORK_STATES, isOverdue, SAMPLE_DATE } from '../prototype/workspace'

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
  sampleNotice,
  evidenceRequest,
  signedIn,
}) {
  const [taskFilter, setTaskFilter] = useState('all')
  const project = workspaceProject || sampleProject
  const tasks = project ? projectTasks(project) : []
  const selectedTask = tasks.find(task => task.id === selectedTaskId)
  const includeTask = task => taskFilter === 'all' || (taskFilter === 'overdue' ? isOverdue(task) : task.due_date && task.due_date >= SAMPLE_DATE && task.work_status !== 'accepted_done')
  return (
    <div className="tab-pane roadmap-pane">
      {/* Roadmap Header */}
      <div className="roadmap-header">
        <div>
          <span className="spec-tag">PROGRESS TRACKER</span>
          <h2>Milestone Roadmap & Development Stages</h2>
          <p className="spec-sub">
            Track current progress from initial architecture to production deployment.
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

      {/* Progress Bar */}
      {sampleProject && <>
        <div className="prototype-section-head"><label className="prototype-filter">Show sample tasks<select value={taskFilter} onChange={e => setTaskFilter(e.target.value)}><option value="all">All tasks</option><option value="overdue">Overdue</option><option value="upcoming">Upcoming</option></select></label><p className="prototype-clock">Sample date: {SAMPLE_DATE} · Asia/Calcutta. Stage marks are manual progress, not test results.</p></div>
        {selectedTask && !includeTask(selectedTask) && <p className="prototype-clock">The selected task remains open outside the current filter.</p>}
        {!tasks.filter(includeTask).length && <p className="prototype-panel">No sample tasks match this filter. Choose All tasks or set a due date.</p>}
      </>}
      <p role="status">{sampleNotice}</p>
      {selectedTask && <TaskDetail key={`${project.id}:${selectedTask.id}`} task={selectedTask} tasks={tasks} project={project} onSave={onSaveTask} onClose={() => onSelectTask(null)} onNavigate={onNavigate} onFollowupChange={onFollowupChange} onOpenTask={onSelectTask} evidenceRequest={evidenceRequest} signedIn={signedIn}/>}
      <div className="roadmap-overall-bar" role="progressbar" aria-valuenow={progressPercent} aria-valuemin="0" aria-valuemax="100">
        <div className="roadmap-bar-fill" style={{ width: `${progressPercent}%` }}></div>
      </div>

      {/* Development Map Timeline */}
      <div className="map-trail">
        {plan.map((stage, index) => {
          const isMarked = stage.complete
          const isNext = !isMarked && (index === 0 || plan[index - 1]?.complete)

          return (
            <div
              key={stage.id || index}
              className={`map-node ${isMarked ? 'is-marked' : ''} ${isNext ? 'is-active-target' : ''}`}
            >
              {/* Timeline Indicator Column */}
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

              {/* Waypoint Stage Card */}
              <div className="waypoint-card">
                <div className="waypoint-card-header">
                  <div className="waypoint-header-left">
                    <span className="stage-index-badge">STAGE {String(index + 1).padStart(2, '0')}</span>
                    <span className={`status-text-kicker ${isMarked ? 'marked' : isNext ? 'active' : 'pending'}`}>
                      {isMarked ? '● Completed' : isNext ? '● Current Focus' : '○ Upcoming'}
                    </span>
                  </div>
                  <div className="waypoint-header-actions">
                    <button
                      type="button"
                      className={`mark-toggle-btn ${isMarked ? 'marked' : ''}`}
                      onClick={() => updateStage(index, 'complete', !stage.complete)}
                    >
                      {isMarked ? '✓ Completed' : 'Mark Stage Done'}
                    </button>
                    {plan.length > 1 && (
                      <button
                        type="button"
                        className="stage-delete-btn"
                        onClick={() => deleteStage(index)}
                        title="Delete stage from plan"
                        aria-label={`Delete stage ${stage.name}`}
                      >
                        ×
                      </button>
                    )}
                  </div>
                </div>

                <div className="waypoint-card-content">
                  {/* Stage Title */}
                  <div className="stage-title-wrap">
                    <input
                      aria-label="Stage name"
                      className="editable-text stage-title"
                      value={stage.name}
                      onChange={(event) => updateStage(index, 'name', event.target.value)}
                      placeholder="Stage name"
                    />
                  </div>

                  {/* Milestone Name */}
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

                  {/* Tasks List */}
                  <div className="waypoint-tasks-container">
                    {(
                      (stage.tasks && stage.tasks.length > 0)
                        ? stage.tasks
                        : (stage.milestones || []).flatMap((m) => m.tasks || [])
                    ).filter(task => !sampleProject || includeTask(task)).map((task) => (
                      <div key={task.id} className={`modern-task-row ${sampleProject ? 'prototype-task-row' : ''}`}>
                        {sampleProject ? <><input
                          type="checkbox"
                          className="task-checkbox"
                          checked={Boolean(task.completed)}
                          onChange={() => toggleTaskComplete(index, task.id, !task.completed)}
                          aria-label={`Mark task ${task.title} complete`}
                        />
                        <input
                          className={`editable-text task-input ${task.completed ? 'task-done' : ''}`}
                          value={task.title}
                          aria-label={`Task title: ${task.title}`}
                          onChange={(e) => updateTaskTitle(task.id, e.target.value)}
                          placeholder="Task description…"
                        /></> : <span className={`task-input ${task.completed ? 'task-done' : ''}`}>{task.title}</span>}
                        {!sampleProject && <span>{task.completed ? 'Complete' : 'Open'}</span>}
                        <button type="button" className="btn btn-secondary" aria-label={`Details: ${task.title}`} onClick={() => onSelectTask(task.id)}>Details →</button>
                        <button
                          type="button"
                          className="task-delete-btn"
                          onClick={() => deleteTask(task.id)}
                          title="Delete task"
                          aria-label={`Delete task ${task.title}`}
                        >
                          ×
                        </button>
                        {sampleProject && <div className="prototype-task-labels"><span>{WORK_STATES[task.work_status] || 'Not started'}</span><span>Priority: {task.priority || 'normal'}</span><span>{task.due_date ? `${task.due_date}${isOverdue(task) ? ' · overdue' : ''}` : 'No due date'}</span><span>Sample evidence: {taskEvidence(sampleProject, task.id).label}</span></div>}
                      </div>
                    ))}

                    {/* Quick Add Task */}
                    <div className="task-quick-add-row">
                      <input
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
    </div>
  )
}
