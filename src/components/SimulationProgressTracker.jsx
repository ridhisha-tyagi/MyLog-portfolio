import { useState } from 'react'
import { SIMULATION_CATALOG } from '../prototype/simulations'
import {
  contextWorkProgress,
  isStepAutoSatisfied,
  getStepProgress,
  buildOutcomeSummary,
} from '../prototype/walkthrough'

export { contextWorkProgress, isStepAutoSatisfied, getStepProgress, buildOutcomeSummary }

export default function SimulationProgressTracker({
  project,
  onNavigate,
  onOpenTask,
  onOpenLilly,
  onFollowupChange,
}) {
  const [collapsed, setCollapsed] = useState(false)
  const [manualIndex, setManualIndex] = useState(0)
  const [showOutcome, setShowOutcome] = useState(false)
  const steps = project?.tour_steps || []

  if (!project?.simulation_kind || !steps.length || project.tour_dismissed) {
    return null
  }

  const catalog = SIMULATION_CATALOG[project.id] || {}
  const statuses = steps.map(step => getStepProgress(project, step))
  const completedCount = statuses.filter(s => s.completed).length
  const skippedCount = statuses.filter(s => s.skipped).length
  const progressPercent = Math.round((completedCount / steps.length) * 100)
  const completedSteps = steps
    .map((step, idx) => ({ step, idx, ...statuses[idx] }))
    .filter(entry => entry.completed || entry.skipped)

  const firstRemainingIdx = statuses.findIndex(s => !s.resolved)
  const activeIdx = Math.min(manualIndex, steps.length - 1)
  const currentStep = steps[activeIdx] || steps[firstRemainingIdx >= 0 ? firstRemainingIdx : 0]
  const currentStatus = statuses[activeIdx]
  const allResolved = statuses.every(s => s.resolved)
  const outcomeOpen = showOutcome || allResolved || completedCount >= steps.length
  const outcome = outcomeOpen ? buildOutcomeSummary(project) : null
  const contextSub = project.id === 'sim-product' && currentStep?.id === 'context_work'
    ? contextWorkProgress(project)
    : null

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

  async function skipStep(stepId) {
    await onFollowupChange?.('/tour', 'POST', { skip_step: stepId })
    const nextRemaining = statuses.findIndex((s, i) => i > activeIdx && !s.resolved)
    if (nextRemaining >= 0) setManualIndex(nextRemaining)
    else if (activeIdx < steps.length - 1) setManualIndex(activeIdx + 1)
  }

  async function unskipStep(stepId) {
    await onFollowupChange?.('/tour', 'POST', { unskip_step: stepId })
  }

  async function resetProgress() {
    await onFollowupChange?.('/tour', 'POST', { reset: true })
    setManualIndex(0)
    setShowOutcome(false)
  }

  return (
    <section className="simulation-guide-bar" aria-label="Simulation Progress Tracker">
      <div className="simulation-guide-head">
        <div className="simulation-guide-title">
          {catalog.startHere && <span className="start-here-label">Start here</span>}
          <span className="spec-tag">Guided walkthrough</span>
          <strong>{project.name}</strong>
          <span className="prototype-clock sim-tracker-counts">
            {completedCount}/{steps.length} completed ({progressPercent}%)
            {skippedCount > 0 ? ` · ${skippedCount} skipped` : ''}
          </span>
        </div>
        <div className="prototype-inline-actions">
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            aria-expanded={outcomeOpen}
            onClick={() => setShowOutcome(prev => !prev)}
          >
            {outcomeOpen ? 'Hide outcome' : 'Outcome summary'}
          </button>
          {((project.tour_skipped?.length || 0) > 0 || (project.tour_signals?.length || 0) > 0) && (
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
            {collapsed ? 'Expand' : 'Minimize'}
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => onFollowupChange?.('/tour', 'POST', { dismissed: true })}
          >
            Hide
          </button>
        </div>
      </div>

      {!collapsed && catalog.intro && (
        <p className="sim-sample-intro">
          <strong>Situation:</strong> {catalog.intro}
        </p>
      )}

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
            className={`sim-tracker-progress-fill ${completedCount === steps.length ? 'is-complete' : ''}`}
            style={{ width: `${progressPercent}%` }}
          />
        </div>
        <div className="sim-tracker-progress-meta">
          <span>
            {completedCount === steps.length
              ? 'All walkthrough actions completed in this workspace.'
              : allResolved
                ? `${completedCount} completed · ${skippedCount} skipped. Revisit any skipped step or inspect the outcome below.`
                : `Next action: Step ${(firstRemainingIdx >= 0 ? firstRemainingIdx : activeIdx) + 1} — ${steps[firstRemainingIdx >= 0 ? firstRemainingIdx : activeIdx].title}`}
          </span>
          <span className="sim-tracker-pct">{progressPercent}%</span>
        </div>
      </div>

      {!collapsed && (
        <>
          <div className="simulation-steps-strip" role="tablist" aria-label="Walkthrough steps">
            {steps.map((step, idx) => {
              const { completed, skipped } = statuses[idx]
              const active = idx === activeIdx
              return (
                <button
                  key={step.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  className={`simulation-step-tab ${active ? 'active' : ''} ${completed ? 'is-done' : ''} ${skipped ? 'is-skipped' : ''}`}
                  onClick={() => setManualIndex(idx)}
                >
                  <span>{completed ? '✓' : skipped ? '↷' : `${idx + 1}.`}</span>
                  <span>{step.title}</span>
                </button>
              )
            })}
          </div>

          <div className="sim-tracker-split">
            <div className="simulation-guide-body">
              <div>
                <span className={`sim-step-status-kicker ${currentStatus.skipped ? 'is-skipped' : currentStatus.completed ? 'is-done' : ''}`}>
                  Step {activeIdx + 1} of {steps.length} · {currentStatus.completed ? 'Completed' : currentStatus.skipped ? 'Skipped' : 'Next action'}
                </span>
                <strong>{currentStep.title}</strong>
                <p>{currentStep.detail}</p>
                {currentStep.nextAction && !currentStatus.completed && (
                  <p className="sim-step-next-action">
                    <strong>Try this:</strong> {currentStep.nextAction}
                  </p>
                )}
                {contextSub && !currentStatus.completed && (
                  <p className="sim-step-subchecks">
                    <span>{contextSub.addedContext ? '✓ Context added' : '○ Add a comment or attachment on a task'}</span>
                    <span> · </span>
                    <span>{contextSub.movedWork ? '✓ Task moved forward' : '○ Change a task status on the Board'}</span>
                  </p>
                )}
              </div>
              <div className="prototype-inline-actions">
                <button type="button" className="btn btn-primary btn-sm" onClick={() => goStep(currentStep)}>
                  {currentStep.ctaLabel || (currentStep.action === 'open_lilly' ? 'Ask Lilly →' : 'Go to step →')}
                </button>
                {!currentStatus.completed && !currentStatus.skipped && (
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => skipStep(currentStep.id)}>
                    Skip step
                  </button>
                )}
                {currentStatus.skipped && (
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => unskipStep(currentStep.id)}>
                    Unskip step
                  </button>
                )}
                {activeIdx < steps.length - 1 && (
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => setManualIndex(activeIdx + 1)}>
                    Next step →
                  </button>
                )}
              </div>
            </div>

            <div className="sim-completed-panel" aria-label="Walkthrough step status list">
              <div className="sim-completed-head">
                <strong>
                  Step status ({completedCount}/{steps.length} completed{skippedCount > 0 ? ` · ${skippedCount} skipped` : ''})
                </strong>
              </div>
              {completedSteps.length === 0 ? (
                <p className="sim-completed-empty">
                  No steps completed yet. Follow &ldquo;{currentStep.ctaLabel || 'Go to step →'}&rdquo; to perform the action in the workspace.
                </p>
              ) : (
                <ul className="sim-completed-list">
                  {completedSteps.map(({ step, idx, completed, skipped }) => (
                    <li key={step.id} className={`sim-completed-item ${skipped ? 'is-skipped' : ''}`}>
                      <span className={skipped ? 'sim-skipped-icon' : 'sim-completed-check'} aria-hidden="true">
                        {skipped ? '↷' : '✓'}
                      </span>
                      <div className="sim-completed-text">
                        <span className="sim-completed-title">Step {idx + 1}: {step.title}</span>
                        <span className="sim-completed-source">
                          {completed ? 'Completed' : 'Skipped'}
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
                        {skipped ? 'Try now' : 'Revisit'}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </>
      )}

      {outcome && (
        <div className="sim-outcome-summary" aria-label="Sample outcome summary">
          <div className="sim-outcome-col">
            <span className="sim-outcome-kicker">What changed</span>
            {outcome.changed.length ? (
              <ul>{outcome.changed.map((line, i) => <li key={i}>{line}</li>)}</ul>
            ) : (
              <p>Initial sample state — try the walkthrough steps above to generate workspace changes.</p>
            )}
          </div>
          <div className="sim-outcome-col">
            <span className="sim-outcome-kicker">What remains unresolved</span>
            {outcome.unresolved.length ? (
              <ul>{outcome.unresolved.map((line, i) => <li key={i}>{line}</li>)}</ul>
            ) : (
              <p>No unresolved blockers, bugs, or pending reviews remain.</p>
            )}
          </div>
          <div className="sim-outcome-col">
            <span className="sim-outcome-kicker">Next coding session needs</span>
            <ul>{outcome.nextNeeds.map((line, i) => <li key={i}>{line}</li>)}</ul>
          </div>
        </div>
      )}
    </section>
  )
}
