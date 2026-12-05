import ProjectHealth from './ProjectHealth'

export default function TopNav({
  currentProject,
  projectNameInput,
  setProjectNameInput,
  handleCommitProjectName,
  onOpenQuickLog,
  onOpenSearch,
  onOpenDeleteModal,
  activeTab,
  setActiveTab,
}) {
  return (
    <header className="workspace-top-header" role="banner">
      <div className="top-header-left">
        <div className="top-project-title-group">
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

        <ProjectHealth
          currentProject={currentProject}
          activeTab={activeTab}
          onNavigate={setActiveTab}
        />
      </div>

      <div className="top-header-right">
        <div className="quick-action-cluster">
          {onOpenSearch && (
            <button
              type="button"
              className="btn-quick-outline"
              onClick={onOpenSearch}
              title="Search tasks, decisions, notes, and evidence (Ctrl/Cmd+K)"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <circle cx="11" cy="11" r="8" />
                <path d="m21 21-4.3-4.3" />
              </svg>
              <span>Search</span>
              <kbd className="btn-kbd-hint" aria-hidden="true">⌘K</kbd>
            </button>
          )}

          <button
            type="button"
            className="btn-quick-outline"
            onClick={() => onOpenQuickLog('decision')}
            title="Record an architectural decision"
          >
            <span>+ Decision</span>
          </button>

          <button
            type="button"
            className="btn-quick-outline"
            onClick={() => onOpenQuickLog('blocker')}
            title="Report a technical blocker"
          >
            <span>+ Blocker</span>
          </button>

          {currentProject?.isPrototype && (
            <button
              type="button"
              className="btn-quick-outline"
              onClick={() => onOpenQuickLog('reminder')}
              title="Set a task reminder"
            >
              <span>+ Reminder</span>
            </button>
          )}

          <button
            type="button"
            className="btn-quick-log"
            onClick={() => onOpenQuickLog('ai')}
            title="Log development update with AI organizer"
          >
            <span>Log update</span>
          </button>
        </div>

        {!currentProject?.simulation_kind && (
          <button
            type="button"
            className="btn-quick-icon delete-btn"
            onClick={onOpenDeleteModal}
            title="Delete this workspace"
            aria-label="Delete workspace"
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M3 6h18" />
              <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
              <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
            </svg>
          </button>
        )}
      </div>
    </header>
  )
}
