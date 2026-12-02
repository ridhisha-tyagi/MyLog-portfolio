import { pendingReviews } from '../prototype/reviews'

export default function Sidebar({
  onSignOut,
  signingOut,
  currentProject,
  activeTab,
  setActiveTab,
  onBackToLanding,
  isCollapsed,
  setIsCollapsed,
  theme,
  setTheme,
}) {
  const tabs = [
    { id: 'overview', label: 'Overview', icon: '◉' },
    { id: 'plan', label: 'Plan', icon: '🗺️' },
    { id: 'knowledge', label: 'Knowledge', icon: '📋' },
    { id: 'activity', label: 'Activity', icon: '📡' },
    { id: 'review', label: 'Review', icon: '✓', count: currentProject ? pendingReviews(currentProject).length : 0 },
    { id: 'utilities', label: 'Utilities', icon: '⚙️' },

  ]

  return (
    <aside className={`workspace-sidebar ${isCollapsed ? 'is-collapsed' : ''}`} aria-label="Project Navigation">
      {/* Brand & Back to Workspaces Header */}
      <div className="sidebar-brand-row">
        <button
          type="button"
          className="sidebar-brand-back-btn"
          onClick={onBackToLanding}
          title="← Back to all workspaces"
          aria-label="Back to all workspaces"
        >
          <span className="brand-back-arrow" aria-hidden="true">←</span>
          <span className="brand-dot" aria-hidden="true"></span>
          {!isCollapsed && (
            <div className="brand-text">
              <span className="brand-title">MyLog</span>
              <span className="brand-subtitle">Product Cockpit</span>
            </div>
          )}
        </button>
        <button
          type="button"
          className="sidebar-collapse-btn"
          onClick={() => setIsCollapsed(!isCollapsed)}
          title={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {isCollapsed ? '»' : '«'}
        </button>
      </div>

      {/* Current Project Card in Sidebar */}
      {!isCollapsed && currentProject && (
        <div className="sidebar-current-project-badge">
          <div className="active-badge-dot"></div>
          <div className="active-project-details">
            <span className="active-project-tag">ACTIVE WORKSPACE</span>
            <span className="active-project-name">{currentProject.name}</span>
          </div>
        </div>
      )}

      {/* Workspace Cockpit Navigation Tabs */}
      <nav className="sidebar-nav" aria-label="Workspace Tabs">
        {!isCollapsed && <div className="sidebar-section-label">COCKPIT VIEWS</div>}
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id
          return (
            <button
              key={tab.id}
              type="button"
              className={`sidebar-tab-btn ${isActive ? 'active' : ''}`}
              onClick={() => setActiveTab(tab.id)}
              title={tab.label}
              aria-label={tab.label}
              aria-current={isActive ? 'page' : undefined}
            >
              <span className="tab-icon" aria-hidden="true">
                {tab.icon}
              </span>
              {!isCollapsed && <span className="tab-label">{tab.label}</span>}
              {typeof tab.count === 'number' && tab.count > 0 && (
                <span className={`tab-badge ${isCollapsed ? 'is-compact' : ''}`} aria-label={`${tab.count} pending`}>
                  {tab.count}
                </span>
              )}
            </button>
          )
        })}
        {onSignOut && (
          <button type="button" className="sidebar-tab-btn" disabled={signingOut}
            aria-label="Sign out" title="Sign out" onClick={onSignOut}>
            <span className="tab-icon" aria-hidden="true">↪</span>
            <span className="tab-label">{signingOut ? 'Signing out…' : 'Sign out'}</span>
          </button>
        )}
      </nav>

      {/* Footer & Theme Toggle */}
      <div className="sidebar-footer">
        {!isCollapsed ? (
          <>
            <button
              type="button"
              className="sidebar-theme-toggle"
              onClick={() => {
                const themes = ['sakura-light', 'sakura-dark', 'sapphire', 'crimson']
                const next = themes[(themes.indexOf(theme) + 1) % themes.length]
                setTheme(next)
              }}
              title="Cycle color theme"
            >
              <span>🎨</span>
              <span>Theme</span>
            </button>
            <span className="sidebar-version-tag">v2.1</span>
          </>
        ) : (
          <button
            type="button"
            className="sidebar-theme-toggle icon-only"
            onClick={() => {
              const themes = ['sakura-light', 'sakura-dark', 'sapphire', 'crimson']
              const next = themes[(themes.indexOf(theme) + 1) % themes.length]
              setTheme(next)
            }}
            title="Cycle theme"
          >
            🎨
          </button>
        )}
      </div>
    </aside>
  )
}
