import { pendingReviews } from '../prototype/reviews'

function NavIcon({ name }) {
  const common = { width: 16, height: 16, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true }
  switch (name) {
    case 'overview':
      return <svg {...common}><rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" /></svg>
    case 'plan':
      return <svg {...common}><path d="M9 6h11" /><path d="M9 12h11" /><path d="M9 18h11" /><circle cx="4" cy="6" r="1" /><circle cx="4" cy="12" r="1" /><circle cx="4" cy="18" r="1" /></svg>
    case 'knowledge':
      return <svg {...common}><path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20" /></svg>
    case 'activity':
      return <svg {...common}><polyline points="22 12 18 12 15 21 9 3 6 12 2 12" /></svg>
    case 'review':
      return <svg {...common}><path d="M9 11l3 3L22 4" /><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" /></svg>
    case 'utilities':
      return <svg {...common}><path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z" /><circle cx="12" cy="12" r="3" /></svg>
    default:
      return null
  }
}

const THEME_LABELS = {
  'sakura-light': 'Light',
  'sakura-dark': 'Dark',
  sapphire: 'Sapphire',
  crimson: 'Crimson',
}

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
    { id: 'overview', label: 'Overview' },
    { id: 'plan', label: 'Plan' },
    { id: 'knowledge', label: 'Knowledge' },
    { id: 'activity', label: 'Activity' },
    { id: 'review', label: 'Review', count: currentProject ? pendingReviews(currentProject).length : 0 },
    { id: 'utilities', label: 'Utilities' },
  ]

  return (
    <aside className={`workspace-sidebar ${isCollapsed ? 'is-collapsed' : ''}`} aria-label="Project Navigation">
      <div className="sidebar-brand-row">
        <button
          type="button"
          className="sidebar-brand-back-btn"
          onClick={onBackToLanding}
          title="Back to all workspaces"
          aria-label="Back to all workspaces"
        >
          <span className="brand-back-arrow" aria-hidden="true">←</span>
          <span className="sidebar-logo-mark" aria-hidden="true">M</span>
          {!isCollapsed && (
            <div className="brand-text">
              <span className="brand-title">MyLog</span>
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
          {isCollapsed ? '›' : '‹'}
        </button>
      </div>

      {!isCollapsed && currentProject && (
        <div className="sidebar-current-project-badge">
          <div className="active-project-details">
            <span className="active-project-tag">{currentProject.phase || 'Workspace'}</span>
            <span className="active-project-name">{currentProject.name}</span>
          </div>
        </div>
      )}

      <nav className="sidebar-nav" aria-label="Workspace Tabs">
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
                <NavIcon name={tab.id} />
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

      <div className="sidebar-footer">
        {!isCollapsed ? (
          <button
            type="button"
            className="sidebar-theme-toggle"
            onClick={() => {
              const themes = ['sakura-light', 'sakura-dark', 'sapphire', 'crimson']
              const next = themes[(themes.indexOf(theme) + 1) % themes.length]
              setTheme(next)
            }}
            title="Switch color theme"
          >
            <span className="sidebar-theme-swatch" aria-hidden="true" />
            <span>Theme: {THEME_LABELS[theme] || 'Light'}</span>
          </button>
        ) : (
          <button
            type="button"
            className="sidebar-theme-toggle icon-only"
            onClick={() => {
              const themes = ['sakura-light', 'sakura-dark', 'sapphire', 'crimson']
              const next = themes[(themes.indexOf(theme) + 1) % themes.length]
              setTheme(next)
            }}
            title="Switch color theme"
            aria-label="Switch color theme"
          >
            ◐
          </button>
        )}
      </div>
    </aside>
  )
}
