import { useState } from 'react'
import { projectTasks } from '../prototype/workspace'

export function isStepAutoSatisfied(project, step) {
  if (!project || !step) return false
  const tasks = projectTasks(project)
  switch (step.id) {
    case 'overview':
      return Boolean(
        project.activity?.some(e => e.summary?.includes('brief updated')) ||
        project.completeness?.some(c => c.status !== 'pending'),
      )
    case 'evidence':
      return Boolean(
        project.story_fixed ||
        (project.id === 'sim-website' && project.blockers?.length === 0) ||
        project.activity?.some(e => e.source === 'git' && e.date > '2026-11-02T10:00:00'),
      )
    case 'review':
      return Boolean(
        project.actions?.some(a => a.status !== 'pending') ||
        project.update_proposals?.some(p => p.status !== 'pending') ||
        project.document_proposals?.some(p => p.status !== 'pending'),
      )
    case 'exports':
      return Boolean(
        project.sharing?.publications?.length ||
        project.documents?.some(d => d.revisions?.length > 1),
      )
    case 'adrs':
      return Boolean(
        project.decisions?.length > 2 ||
        Object.values(project.decision_versions || {}).some(v => v.length > 1) ||
        project.decisions?.some(d => d.status === 'superseded'),
      )
    case 'criteria':
      return Boolean(
        tasks.some(t => t.id === 'tool-task-scan' && t.criteria_checks?.every(c => c === 'verified')) ||
        tasks.some(t => t.work_status === 'accepted_done' && !['tool-task-flags', 'web-task-hero', 'prod-task-schema'].includes(t.id)),
      )
    case 'focus':
      return Boolean(
        project.id === 'sim-tool' &&
        tasks.some(t => t.revision > 1 || (t.id === 'tool-task-report' && t.work_status !== 'in_progress')),
      )
    case 'handoff':
      return Boolean(
        project.sessions?.length > 1 ||
        project.story_fixed ||
        project.sessions?.some(s => s.id === 'tool-sess-1' && s.status === 'active'),
      )
    case 'board':
      return Boolean(
        tasks.some(t => t.id === 'prod-task-keys' && t.work_status !== 'planned') ||
        tasks.some(t => t.id === 'prod-task-assign' && t.work_status !== 'in_progress'),
      )
    case 'promote':
      return Boolean(project.bugs?.some(b => b.id === 'prod-bug-scroll' && b.task_id))
    case 'collab':
      return Boolean(tasks.some(t => (t.comments?.length || 0) > 2 || (t.attachments?.length || 0) > 1))
    case 'lilly':
      return Boolean((project.chat_messages?.length || 0) > 0)
    default:
      return false
  }
}

export function getStepProgress(project, step) {
  const autoDone = isStepAutoSatisfied(project, step)
  const manualDone = Boolean((project?.tour_skipped || []).includes(step?.id))
  return {
    done: autoDone || manualDone,
    autoDone,
    manualDone,
  }
}

export default function SimulationProgressTracker({
  project,
  onNavigate,
  onOpenTask,
  onOpenLilly,
  onFollowupChange,
}) {
  const [collapsed, setCollapsed] = useState(false)
  const [manualIndex, setManualIndex] = useState(0)
  const steps = project?.tour_steps || []

  if (!project?.isPrototype || !steps.length || project.tour_dismissed) {
    return null
  }

  const statuses = steps.map(step => getStepProgress(project, step))
  const completedCount = statuses.filter(s => s.done).length
  const progressPercent = Math.round((completedCount / steps.length) * 100)
  const completedSteps = steps
    .map((step, idx) => ({ step, idx, ...statuses[idx] }))
    .filter(entry => entry.done)

  const firstIncompleteIdx = statuses.findIndex(s => !s.done)
  const activeIdx = Math.min(manualIndex, steps.length - 1)
  const currentStep = steps[activeIdx] || steps[firstIncompleteIdx >= 0 ? firstIncompleteIdx : 0]
  const currentStatus = statuses[activeIdx]

  function goStep(step) {
    if (step.action === 'open_lilly') {
      onOpenLilly?.()
      return
    }
    if (step.taskId) {
      onOpenTask?.(step.taskId)
      return
    }
    if (step.tab) {
      onNavigate?.(step.tab, step.focus)
    }
  }

  async function markStepDone(stepId) {
    await onFollowupChange?.('/tour', 'POST', { skip_step: stepId })
    const nextIncomplete = statuses.findIndex((s, i) => i > activeIdx && !s.done)
    if (nextIncomplete >= 0) setManualIndex(nextIncomplete)
    else if (activeIdx < steps.length - 1) setManualIndex(activeIdx + 1)
  }

  async function undoManualStep(stepId) {
    await onFollowupChange?.('/tour', 'POST', { unskip_step: stepId })
  }

  async function resetProgress() {
    await onFollowupChange?.('/tour', 'POST', { reset: true })
    setManualIndex(0)
  }

  return (
    <section className="simulation-guide-bar" aria-label="Simulation Progress Tracker">
      <div className="simulation-guide-head">
        <div className="simulation-guide-title">
          <span className="spec-tag">SIMULATION PROGRESS TRACKER</span>
          <strong>{project.name}</strong>
          <span className="prototype-clock">
            {completedCount} of {steps.length} steps completed ({progressPercent}%)
          </span>
        </div>
        <div className="prototype-inline-actions">
          {(project.tour_skipped?.length || 0) > 0 && (
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={resetProgress}
            >
              Reset tracker
            </button>
          )}
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => setCollapsed(prev => !prev)}
          >
            {collapsed ? 'Expand tracker' : 'Minimize'}
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => onFollowupChange?.('/tour', 'POST', { dismissed: true })}
          >
            Hide tracker
          </button>
        </div>
      </div>

      <div className="sim-tracker-progress-wrap">
        <div
          className="sim-tracker-progress-track"
          role="progressbar"
          aria-label="Simulation walkthrough progress"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={progressPercent}
        >
          <div
            className={`sim-tracker-progress-fill ${progressPercent === 100 ? 'is-complete' : ''}`}
            style={{ width: `${progressPercent}%` }}
          />
        </div>
        <div className="sim-tracker-progress-meta">
          <span>
            {progressPercent === 100
              ? 'All guided steps completed for this simulation.'
              : `Next suggested: Step ${(firstIncompleteIdx >= 0 ? firstIncompleteIdx : activeIdx) + 1} — ${steps[firstIncompleteIdx >= 0 ? firstIncompleteIdx : activeIdx].title}`}
          </span>
          <span className="sim-tracker-pct">{progressPercent}%</span>
        </div>
      </div>

      {!collapsed && (
        <>
          <div className="simulation-steps-strip" role="tablist" aria-label="Walkthrough steps">
            {steps.map((step, idx) => {
              const done = statuses[idx].done
              const active = idx === activeIdx
              return (
                <button
                  key={step.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  className={`simulation-step-tab ${active ? 'active' : ''} ${done ? 'is-done' : ''}`}
                  onClick={() => setManualIndex(idx)}
                >
                  <span>{done ? '✓' : `${idx + 1}.`}</span>
                  <span>{step.title}</span>
                </button>
              )
            })}
          </div>

          <div className="sim-tracker-split">
            <div className="simulation-guide-body">
              <div>
                <span className="sim-step-status-kicker">
                  Step {activeIdx + 1} of {steps.length} · {currentStatus.done ? 'Completed' : 'In progress'}
                </span>
                <strong>{currentStep.title}</strong>
                <p>{currentStep.detail}</p>
              </div>
              <div className="prototype-inline-actions">
                <button type="button" className="btn btn-primary btn-sm" onClick={() => goStep(currentStep)}>
                  {currentStep.action === 'open_lilly' ? 'Ask Lilly →' : 'Go to step →'}
                </button>
                {!currentStatus.done ? (
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => markStepDone(currentStep.id)}>
                    Mark step done
                  </button>
                ) : (
                  currentStatus.manualDone && !currentStatus.autoDone && (
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => undoManualStep(currentStep.id)}>
                      Undo done
                    </button>
                  )
                )}
                {activeIdx < steps.length - 1 && (
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => setManualIndex(activeIdx + 1)}>
                    Next step →
                  </button>
                )}
              </div>
            </div>

            <div className="sim-completed-panel" aria-label="Completed simulation steps">
              <div className="sim-completed-head">
                <strong>Completed steps ({completedCount}/{steps.length})</strong>
              </div>
              {completedSteps.length === 0 ? (
                <p className="sim-completed-empty">
                  No steps completed yet. Use &ldquo;Go to step →&rdquo; or check off steps as you explore.
                </p>
              ) : (
                <ul className="sim-completed-list">
                  {completedSteps.map(({ step, idx, autoDone }) => (
                    <li key={step.id} className="sim-completed-item">
                      <span className="sim-completed-check" aria-hidden="true">✓</span>
                      <div className="sim-completed-text">
                        <span className="sim-completed-title">Step {idx + 1}: {step.title}</span>
                        <span className="sim-completed-source">
                          {autoDone ? 'Completed in workspace' : 'Marked done'}
                        </span>
                      </div>
                      <button
                        type="button"
                        className="sim-completed-jump"
                        onClick={() => {
                          setManualIndex(idx)
                          goStep(step)
                        }}
                      >
                        Revisit
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </>
      )}
    </section>
  )
}
