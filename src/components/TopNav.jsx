export default function TopNav({
  currentProject,
  projectNameInput,
  setProjectNameInput,
  handleCommitProjectName,
  onOpenQuickLog,
  onOpenDownloadModal,
  onOpenDeleteModal,
  onBackToLanding,
  completedCount,
  totalCount,
  progressPercent,
  activeTab,
  setActiveTab,
}) {
  const decisionsCount = currentProject?.decisions?.length || 0
  const blockersCount = currentProject?.blockers?.length || 0

  return (
    <header className="workspace-top-header" role="banner">
      <div className="top-header-left">
        <div className="top-project-title-group">
          <span className="project-type-indicator">WORKSPACE</span>
          <input
            className="top-editable-title"
            value={projectNameInput}
            onChange={(e) => setProjectNameInput(e.target.value)}
            onBlur={() => handleCommitProjectName(projectNameInput)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') e.currentTarget.blur()
              else if (e.key === 'Escape') {
                setProjectNameInput(currentProject?.name || '')
                e.currentTarget.blur()
              }
            }}
            title="Click to rename workspace"
            aria-label="Workspace Name"
          />
        </div>

        {/* Case-Specific Workspace Metrics: Completed Stages, Decisions, Blockers */}
        <div className="top-workspace-metrics-strip">
          {/* 1. Completed Stages Progress */}
          <div
            className={`top-metric-chip ${activeTab === 'plan' ? 'active' : ''}`}
            onClick={() => setActiveTab && setActiveTab('plan')}
            title="Milestone roadmap: Click to view stages"
            role="button"
            tabIndex={0}
            onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); setActiveTab('plan') } }}
          >
            <span className="chip-icon" aria-hidden="true">🚀</span>
            <div className="top-progress-bar">
              <div className="top-progress-fill" style={{ width: `${progressPercent}%` }}></div>
            </div>
            <span className="top-progress-text">
              {completedCount}/{totalCount} stages ({progressPercent}%)
            </span>
          </div>

          {/* 2. Architectural Decisions (ADR) */}
          <div
            className={`top-metric-chip ${activeTab === 'knowledge' ? 'active' : ''}`}
            onClick={() => setActiveTab && setActiveTab('decisions')}
            title="Architecture decisions: Click to view ADR ledger"
            role="button"
            tabIndex={0}
            onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); setActiveTab('decisions') } }}
          >
            <span className="chip-icon" aria-hidden="true">⚖️</span>
            <span className="chip-val">{decisionsCount} ADR{decisionsCount !== 1 ? 's' : ''}</span>
          </div>

          {/* 3. Active Technical Blockers */}
          <div
            className={`top-metric-chip ${blockersCount > 0 ? 'has-blockers' : 'all-clear'} ${activeTab === 'activity' ? 'active' : ''}`}
            onClick={() => setActiveTab && setActiveTab('monitor')}
            title={blockersCount > 0 ? `${blockersCount} active technical blocker(s)` : 'Zero active blockers (all systems clear)'}
            role="button"
            tabIndex={0}
            onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); setActiveTab('monitor') } }}
          >
            <span className="chip-icon" aria-hidden="true">{blockersCount > 0 ? '⚠️' : '✓'}</span>
            <span className="chip-val">
              {blockersCount > 0 ? `${blockersCount} Blocker${blockersCount !== 1 ? 's' : ''}` : 'No Blockers'}
            </span>
          </div>
        </div>
      </div>

      <div className="top-header-right">
        {/* Quick Log Action Buttons */}
        <div className="quick-action-cluster">
          <button
            type="button"
            className="btn-quick-log"
            onClick={() => onOpenQuickLog('ai')}
            title="Log development update with AI organizer"
          >
            <span aria-hidden="true">⚡</span>
            <span>Log with AI</span>
          </button>

          <button
            type="button"
            className="btn-quick-outline"
            onClick={() => onOpenQuickLog('decision')}
            title="Record an architectural decision"
          >
            <span>⚖️ + Decision</span>
          </button>

          <button
            type="button"
            className="btn-quick-outline"
            onClick={() => onOpenQuickLog('blocker')}
            title="Report a technical blocker"
          >
            <span>⚠️ + Blocker</span>
          </button>

          <button
            type="button"
            className="btn-quick-outline"
            onClick={() => onOpenQuickLog('reminder')}
            title="Set a project reminder"
          >
            <span>🔔 Reminder</span>
          </button>
        </div>

        {/* Global Utilities */}
        <div className="top-header-divider" aria-hidden="true"></div>

        <button
          type="button"
          className="btn-quick-icon delete-btn"
          disabled={currentProject?.isPrototype}
          onClick={onOpenDeleteModal}
          title={currentProject?.isPrototype ? 'Use Reset sample to restore this workspace' : 'Delete this workspace'}
          aria-label="Delete workspace"
        >
          🗑️
        </button>
      </div>
    </header>
  )
}
