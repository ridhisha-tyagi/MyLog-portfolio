import { useEffect, useRef, useState } from 'react'
import { computeProjectHealth } from '../prototype/readiness'

export default function ProjectHealth({ currentProject, activeTab, onNavigate }) {
  const [nowMs, setNowMs] = useState(() => Date.now())
  const mountSessionRef = useRef({ key: '', mountedAt: Date.now() })

  const latestSessionId = currentProject?.sessions?.at(-1)?.id || ''
  const sessionKey = `${currentProject?.id || ''}:${latestSessionId}`
  if (mountSessionRef.current.key !== sessionKey) {
    mountSessionRef.current = { key: sessionKey, mountedAt: Date.now() }
  }

  const health = computeProjectHealth(currentProject, nowMs, mountSessionRef.current.mountedAt)
  const isActiveSession = health.sessionState === 'active'

  useEffect(() => {
    if (!isActiveSession) return undefined
    setNowMs(Date.now())
    const timer = setInterval(() => setNowMs(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [isActiveSession, sessionKey])

  if (!currentProject) return null

  const decisionsCount = currentProject.decisions?.length || 0
  const isSample = currentProject.isPrototype === true

  return (
    <section className={`project-health-bar is-${health.level}`} aria-label="Project Health">
      <div className="project-health-status" title={`Project Health: ${health.statusLabel}`}>
        <span className={`project-health-dot is-${health.level}`} aria-hidden="true" />
        <span className="project-health-label">Project Health</span>
        <span className="project-health-sep" aria-hidden="true">·</span>
        <span className={`project-health-state is-${health.level}`}>{health.statusLabel}</span>
      </div>

      <span className="project-health-divider" aria-hidden="true" />

      <button
        type="button"
        className={`project-health-metric ${activeTab === 'plan' ? 'active' : ''}`}
        onClick={() => onNavigate?.('plan')}
        title={`${health.completedTasks}/${health.totalTasks} tasks complete · ${health.completedStages}/${health.totalStages} stages complete`}
      >
        <span className="project-health-metric-name">Done</span>
        <span className="top-progress-bar" aria-hidden="true">
          <span className="top-progress-fill" style={{ width: `${health.completionPercent}%` }} />
        </span>
        <span className="project-health-metric-val">{health.completionPercent}%</span>
      </button>

      <span className="project-health-divider" aria-hidden="true" />

      <button
        type="button"
        className={`project-health-metric ${health.openBlockers > 0 ? 'has-blockers' : 'all-clear'} ${activeTab === 'activity' ? 'active' : ''}`}
        onClick={() => onNavigate?.('activity', isSample ? 'sample-evidence-blockers' : undefined)}
        title={health.openBlockers > 0 ? `${health.openBlockers} open technical blocker(s)` : 'Zero open blockers'}
      >
        <span className="project-health-metric-name">Blockers</span>
        <span className="project-health-metric-val">{health.openBlockers}</span>
      </button>

      <span className="project-health-divider" aria-hidden="true" />

      <button
        type="button"
        className="project-health-metric"
        onClick={() => onNavigate?.('activity', health.latestSession?.id ? `session-${health.latestSession.id}` : undefined)}
        title={
          health.latestSession
            ? `Active session: ${health.latestSession.objective} (${health.sessionState})`
            : 'No active coding session logged yet'
        }
      >
        <span className="project-health-metric-name">
          {health.sessionState === 'paused' ? 'Session paused' : 'Session'}
        </span>
        <span className="project-health-metric-val">{health.sessionDurationLabel}</span>
      </button>

      <span className="project-health-divider" aria-hidden="true" />

      <button
        type="button"
        className={`project-health-metric ${activeTab === 'knowledge' ? 'active' : ''}`}
        onClick={() => onNavigate?.('decisions')}
        title="Architecture decisions: Click to view ADR ledger"
      >
        <span className="project-health-metric-name">ADRs</span>
        <span className="project-health-metric-val">{decisionsCount}</span>
      </button>
    </section>
  )
}
