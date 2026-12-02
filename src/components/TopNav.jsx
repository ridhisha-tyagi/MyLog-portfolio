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
              <span>Search</span>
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
        </div>

        <button
          type="button"
          className="btn-quick-icon delete-btn"
          disabled={currentProject?.isPrototype}
          onClick={onOpenDeleteModal}
          title={currentProject?.isPrototype ? 'Use Reset session edits to restore this workspace' : 'Delete this workspace'}
          aria-label="Delete workspace"
        >
          🗑️
        </button>
      </div>
    </header>
  )
}
