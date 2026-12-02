import { useEffect, useRef, useState } from 'react'

export default function LandingPage({
  projects,
  onSelectProject,
  onCreateProject,
  onImportProject,
  onDeleteProject,
  onRenameProject,
  onOpenDownloadModal,
  theme,
  setTheme,
  userEmail = 'Local workspace · authentication not connected',
  onSignOut,
  signingOut,
  serverHealth,
  projectsLoading,
  projectsError,
  onRetryProjects,
}) {
  const [searchQuery, setSearchQuery] = useState('')
  const [clientFilter, setClientFilter] = useState('')
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [newProjectName, setNewProjectName] = useState('')
  const [newProjectDesc, setNewProjectDesc] = useState('')
  const [newProjectProblem, setNewProjectProblem] = useState('')
  const [newProjectTargetUser, setNewProjectTargetUser] = useState('')
  const [newProjectOutcome, setNewProjectOutcome] = useState('')
  const [newProjectTemplate, setNewProjectTemplate] = useState('blank')
  const [importError, setImportError] = useState('')
  const importInputRef = useRef(null)
  const [creatingProject, setCreatingProject] = useState(false)
  const [createError, setCreateError] = useState('')
  const createDialog = useRef(null)
  const createPending = useRef(false)
  const [showSettingsModal, setShowSettingsModal] = useState(false)
  const [editingCardId, setEditingCardId] = useState(null)
  const [editingCardName, setEditingCardName] = useState('')

  const clients = [...new Set(projects.map(project => project.client?.trim()).filter(Boolean))]
    .sort((a, b) => a.localeCompare(b))
  const activeFilter = clients.length > 0 && (clientFilter === 'personal' ||
    clients.some(client => clientFilter === `client:${client}`)) ? clientFilter : ''
  const filteredProjects = projects.filter((p) => {
    const client = p.client?.trim() || ''
    if (activeFilter && activeFilter !== (client ? `client:${client}` : 'personal')) return false
    if (!searchQuery.trim()) return true
    const q = searchQuery.trim().toLowerCase()
    return (
      (p.name || '').toLowerCase().includes(q) ||
      (p.description || '').toLowerCase().includes(q)
    )
  })

  // Total workspaces count
  const totalProjects = projects.length

  useEffect(() => {
    if (!showCreateModal) return
    const trigger = document.activeElement
    const dialog = createDialog.current
    dialog.showModal()
    return () => {
      dialog.close()
      trigger?.focus()
    }
  }, [showCreateModal])

  function openCreateProject() {
    setCreateError('')
    setShowCreateModal(true)
  }

  async function handleCreateSubmit(e) {
    e.preventDefault()
    if (!newProjectName.trim() || createPending.current) return
    createPending.current = true
    setCreatingProject(true)
    setCreateError('')
    try {
      await onCreateProject(newProjectName.trim(), newProjectDesc.trim(), {
        problem: newProjectProblem.trim(),
        target_user: newProjectTargetUser.trim(),
        outcome: newProjectOutcome.trim(),
        template: newProjectTemplate,
      })
      setNewProjectName('')
      setNewProjectDesc('')
      setNewProjectProblem('')
      setNewProjectTargetUser('')
      setNewProjectOutcome('')
      setNewProjectTemplate('blank')
      setShowCreateModal(false)
    } catch (error) {
      setCreateError(error.message || 'Could not create the project. Try again.')
    } finally {
      createPending.current = false
      setCreatingProject(false)
    }
  }

  async function handleImportFile(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file || !onImportProject) return
    setImportError('')
    try {
      const parsed = JSON.parse(await file.text())
      await onImportProject(parsed)
    } catch (error) {
      setImportError(error.message || 'Could not parse this JSON file.')
    }
  }

  function handleCardRenameSubmit(projectId) {
    if (editingCardName.trim()) {
      onRenameProject(projectId, editingCardName.trim())
    }
    setEditingCardId(null)
  }

  return (
    <div className="landing-page-root">
      {/* 1. Global Navigation Bar */}
      <header className="landing-header">
        <div className="landing-brand-group">
          <div className="brand-dot-pulse"></div>
          <div>
            <h1 className="landing-brand-title">MyLog</h1>
            <span className="landing-brand-tagline">Product Development & Living Documentation Cockpit</span>
          </div>
        </div>

        <div className="landing-header-actions">
          {onSignOut && <button type="button" className="btn btn-secondary" disabled={signingOut} onClick={onSignOut}>{signingOut ? 'Signing out…' : 'Sign out'}</button>}
          {/* User Profile Pill */}
          <div className="landing-user-profile" title="Local developer workspace">
            <div className="user-avatar-circle">
              {userEmail.slice(0, 2).toUpperCase()}
            </div>
            <div className="user-info-text">
              <span className="user-name">Developer Workspace</span>
              <span className="user-email-tag">{userEmail}</span>
            </div>
          </div>

          {/* Theme Selector */}
          <div className="landing-theme-picker">
            <select
              value={theme}
              onChange={(e) => setTheme(e.target.value)}
              className="theme-select-input"
              aria-label="Color Theme"
            >
              <option value="sakura-light">🌸 Sakura Light</option>
              <option value="sakura-dark">🌙 Sakura Dark</option>
              <option value="sapphire">🔷 Sapphire Dark</option>
              <option value="crimson">🔴 Crimson Dark</option>
            </select>
          </div>

          {/* Settings Icon Button */}
          <button
            type="button"
            className="landing-icon-only-btn"
            onClick={() => setShowSettingsModal(true)}
            title="System & AI Settings"
            aria-label="Settings"
          >
            ⚙️
          </button>
        </div>
      </header>

      {/* 2. Main Content: Top Hero & Stats followed by Workspaces & Integrations */}
      <main className="landing-main-content">
        {/* Top Hero Overview Section */}
        <section className="landing-hero-section">
          <div className="hero-welcome">
            <span className="hero-status-pill">
              <span className="status-live-dot"></span>
              {serverHealth.ready
                ? (serverHealth.model === 'Portfolio simulation'
                    ? 'Interactive portfolio · Local browser persistence'
                    : serverHealth.connected
                      ? (serverHealth.hasApiKey ? 'Server reachable · AI key configured' : 'Server reachable · Simulated AI mode')
                      : 'Server unavailable')
                : 'Initializing workspace…'}
            </span>
            <h2 className="hero-title">Product Development Workspaces</h2>
            <p className="hero-subtext">
              Development memory for solo builders working with AI coding tools: define your brief, connect read-only sources, track commits vs. test evidence, review proposals, and resume with context.
            </p>
          </div>
        </section>

        {/* 3. Workspaces Grid Section */}
        <section className="workspaces-section" aria-busy={projectsLoading}>
          <div className="workspaces-toolbar">
            <div className="toolbar-left">
              <h3 className="section-heading">Your Workspaces</h3>
              {!projectsLoading && !projectsError && <span className="section-badge">{filteredProjects.length} Total</span>}
            </div>
            {projects.length > 0 && <div className="toolbar-right">
              {clients.length > 0 && <label>Client or group
                <select className="record-input" value={activeFilter} onChange={event => setClientFilter(event.target.value)}>
                  <option value="">All workspaces</option>
                  <option value="personal">Personal workspaces</option>
                  {clients.map(client => <option key={client} value={`client:${client}`}>{client}</option>)}
                </select>
              </label>}
              <div className="search-box-wrapper">
                <span className="search-icon" aria-hidden="true">🔍</span>
                <input
                  type="text"
                  placeholder="Filter workspaces by title or description..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="search-box-input"
                  aria-label="Filter workspaces"
                />
              </div>
              {onImportProject && (
                <>
                  <input
                    ref={importInputRef}
                    type="file"
                    accept="application/json,.json"
                    hidden
                    onChange={handleImportFile}
                  />
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => importInputRef.current?.click()}
                    disabled={projectsLoading || Boolean(projectsError)}
                  >
                    Import JSON
                  </button>
                </>
              )}
              <button
                type="button"
                className="btn btn-primary"
                onClick={openCreateProject}
                disabled={projectsLoading || Boolean(projectsError)}
              >
                Create project
              </button>
            </div>}
          </div>
          {importError && <p role="alert" className="workspace-load-feedback">{importError}</p>}

          {projectsLoading ? <p role="status">Loading your workspaces…</p> : projectsError ? (
            <div className="workspace-load-feedback"><p role="alert">{projectsError}</p><button className="btn btn-secondary" onClick={onRetryProjects}>Retry projects</button></div>
          ) : projects.length === 0 ? (
            <div className="empty-workspaces-card">
              <div className="empty-icon">📂</div>
              <h4>Create your first project</h4>
              <p>Give your project a name and an optional summary to get started.</p>
              <button
                type="button"
                className="btn btn-primary"
                onClick={openCreateProject}
              >
                Create project
              </button>
            </div>
          ) : filteredProjects.length === 0 ? (
            <div className="empty-workspaces-card">
              <h4>No matching projects</h4>
              <p>Try a different search or client filter.</p>
              <button type="button" className="btn btn-secondary" onClick={() => { setSearchQuery(''); setClientFilter('') }}>Clear filters</button>
            </div>
          ) : (
            <div className="workspaces-grid">
              {filteredProjects.map((project) => {
                const stages = project.stages || []
                const completedCount = project.completed_stages ?? stages.filter((s) => s.complete).length
                const totalCount = project.total_stages ?? stages.length
                const percent = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0
                const decisionsCount = project.decisions?.length || 0
                const blockersCount = project.blockers?.length || 0

                return (
                  <article key={project.id} className="workspace-project-card">
                    {/* Card Top Row */}
                    <div className="project-card-header">
                      <div className="project-badge-icon">
                        {project.name.charAt(0).toUpperCase()}
                      </div>
                      <div className="project-card-actions" onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          className="card-mini-btn"
                          title="Rename workspace"
                          onClick={() => {
                            setEditingCardId(project.id)
                            setEditingCardName(project.name)
                          }}
                        >
                          ✏️
                        </button>
                        <button
                          type="button"
                          className="card-mini-btn danger"
                          title="Delete workspace"
                          onClick={() => onDeleteProject(project)}
                        >
                          🗑️
                        </button>
                      </div>
                    </div>

                    {/* Project Title & Description */}
                    <div className="project-card-body">
                      {editingCardId === project.id ? (
                        <div className="card-rename-group" onClick={(e) => e.stopPropagation()}>
                          <input
                            type="text"
                            value={editingCardName}
                            onChange={(e) => setEditingCardName(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') handleCardRenameSubmit(project.id)
                              else if (e.key === 'Escape') setEditingCardId(null)
                            }}
                            className="card-rename-input"
                            aria-label="Project name"
                            autoFocus
                          />
                          <button
                            type="button"
                            className="btn btn-sm btn-primary"
                            onClick={() => handleCardRenameSubmit(project.id)}
                          >
                            Save
                          </button>
                          <button
                            type="button"
                            className="btn btn-sm btn-secondary"
                            onClick={() => setEditingCardId(null)}
                          >
                            ✕
                          </button>
                        </div>
                      ) : (
                        <h4 className="project-card-title">{project.name}</h4>
                      )}

                      <p className="project-card-desc">
                        {project.description || 'Living development workspace and AI documentation context.'}
                      </p>
                      {project.client?.trim() && <p className="project-card-desc">{project.client.trim()}</p>}
                    </div>

                    {/* Progress Bar & Stats */}
                    <div className="project-card-progress">
                      <div className="progress-labels">
                        <span className="progress-label-text">Milestone Progress</span>
                        <span className="progress-label-pct">{percent}%</span>
                      </div>
                      <div className="progress-bar-track">
                        <div
                          className="progress-bar-indicator"
                          style={{ width: `${percent}%` }}
                        ></div>
                      </div>
                      <div className="progress-sub-stats">
                        <span>{completedCount}/{totalCount} stages</span>
                        <span>·</span>
                        <span>{decisionsCount} ADRs</span>
                        {blockersCount > 0 && (
                          <>
                            <span>·</span>
                            <span className="blocker-warning-badge">{blockersCount} Blocker{blockersCount > 1 ? 's' : ''}</span>
                          </>
                        )}
                      </div>
                    </div>

                    {/* Card Footer: Enter Workspace CTA */}
                    <div className="project-card-footer">
                      <button
                        type="button"
                        className="btn-enter-workspace"
                        aria-label={`Open project: ${project.name}`}
                        onClick={() => onSelectProject(project.id)}
                      >
                        <span>Enter Workspace</span>
                        <span className="arrow-icon">→</span>
                      </button>
                    </div>
                  </article>
                )
              })}
            </div>
          )}
        </section>

      </main>

      <footer className="landing-footer" aria-label="Workspace directory footer">
        <div className="landing-footer-inner">
          <div className="landing-footer-grid">
            <div className="landing-footer-brand">
              <strong>MyLog</strong>
              <p>Development memory and living project cockpit for solo builders working with AI coding tools.</p>
            </div>

            <div className="landing-footer-col">
              <h4>Quick actions</h4>
              <ul>
                {projects[0] && (
                  <li>
                    <button type="button" className="landing-footer-link" onClick={() => onSelectProject(projects[0].id)}>
                      Open {projects[0].name}
                    </button>
                  </li>
                )}
                <li>
                  <button type="button" className="landing-footer-link" onClick={openCreateProject}>
                    New workspace
                  </button>
                </li>
                {onImportProject && (
                  <li>
                    <button type="button" className="landing-footer-link" onClick={() => importInputRef.current?.click()}>
                      Import workspace JSON
                    </button>
                  </li>
                )}
                <li>
                  <button type="button" className="landing-footer-link" onClick={() => setShowSettingsModal(true)}>
                    Cockpit settings
                  </button>
                </li>
              </ul>
            </div>

            <div className="landing-footer-col">
              <h4>Development loop</h4>
              <p>Plan, develop, observe commits vs. tests, review proposals, and resume with context. Saved locally in your browser without modifying repository files.</p>
            </div>
          </div>

          <div className="landing-footer-bottom">
            <span>MyLog · Development Memory Cockpit</span>
            <span>{totalProjects} workspace{totalProjects === 1 ? '' : 's'} · Ctrl/Cmd+K search inside any project</span>
          </div>
        </div>
      </footer>

      {/* 5. Create Workspace Modal */}
      {showCreateModal && (
        <dialog ref={createDialog} className="modal-card workspace-create-dialog" aria-labelledby="create-project-title"
          onCancel={event => {
            event.preventDefault()
            if (!createPending.current) setShowCreateModal(false)
          }}>
            <div className="modal-header">
              <span className="brand-dot" aria-hidden="true"></span>
              <div>
                <h3 id="create-project-title">Create project</h3>
                <p className="modal-subtitle">Start with a name and optional summary.</p>
              </div>
            </div>

            <form onSubmit={handleCreateSubmit} className="modal-form">
              <div className="form-group">
                <label htmlFor="new-proj-name" className="form-label">
                  Project name <span className="required-star">*</span>
                </label>
                <input
                  id="new-proj-name"
                  type="text"
                  placeholder="e.g. MyMobileApp, PrepStack, BillingPortal"
                  value={newProjectName}
                  onChange={(e) => setNewProjectName(e.target.value)}
                  className="form-input"
                  required
                  readOnly={creatingProject}
                  autoFocus
                />
              </div>

              <div className="form-group">
                <label htmlFor="new-proj-desc" className="form-label">
                  Project summary (optional)
                </label>
                <textarea
                  id="new-proj-desc"
                  placeholder="Describe the product goals and release outcome..."
                  value={newProjectDesc}
                  onChange={(e) => setNewProjectDesc(e.target.value)}
                  className="form-textarea"
                  rows={2}
                  readOnly={creatingProject}
                ></textarea>
              </div>

              <div className="form-group">
                <label htmlFor="new-proj-problem" className="form-label">
                  Problem you are solving (optional)
                </label>
                <input
                  id="new-proj-problem"
                  type="text"
                  placeholder="e.g. Manual expense imports lose invalid rows"
                  value={newProjectProblem}
                  onChange={(e) => setNewProjectProblem(e.target.value)}
                  className="form-input"
                  readOnly={creatingProject}
                />
              </div>

              <div className="form-group">
                <label htmlFor="new-proj-user" className="form-label">
                  Intended user (optional)
                </label>
                <input
                  id="new-proj-user"
                  type="text"
                  placeholder="e.g. Solo freelancer tracking monthly invoices"
                  value={newProjectTargetUser}
                  onChange={(e) => setNewProjectTargetUser(e.target.value)}
                  className="form-input"
                  readOnly={creatingProject}
                />
              </div>

              <div className="form-group">
                <label htmlFor="new-proj-template" className="form-label">
                  Starter template
                </label>
                <select
                  id="new-proj-template"
                  value={newProjectTemplate}
                  onChange={(e) => setNewProjectTemplate(e.target.value)}
                  className="form-input"
                  disabled={creatingProject}
                >
                  <option value="blank">Blank workspace</option>
                  <option value="saas">Web / SaaS MVP (stages, scope &amp; starter ADR)</option>
                  <option value="cli">CLI / Developer Tool (flags, offline rules &amp; tests)</option>
                  <option value="extension">Browser Extension (Manifest V3 &amp; permissions)</option>
                </select>
              </div>

              <div className="form-group">
                <label htmlFor="new-proj-outcome" className="form-label">
                  Desired outcome (optional)
                </label>
                <input
                  id="new-proj-outcome"
                  type="text"
                  placeholder="e.g. Preview CSV and fix malformed rows before saving"
                  value={newProjectOutcome}
                  onChange={(e) => setNewProjectOutcome(e.target.value)}
                  className="form-input"
                  readOnly={creatingProject}
                />
              </div>

              {createError && <div>
                <p role="alert">{createError}</p>
                <button type="button" className="btn btn-secondary" onClick={() => {
                  setShowCreateModal(false)
                  onRetryProjects()
                }}>Check workspace list</button>
              </div>}
              {creatingProject && <p role="status">Saving your project…</p>}
              <div className="modal-actions-row" style={{ marginTop: '0.75rem', justifyContent: 'flex-end' }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setShowCreateModal(false)}
                  disabled={creatingProject}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={creatingProject || !newProjectName.trim()}
                >
                  {creatingProject ? 'Creating…' : 'Create project'}
                </button>
              </div>
            </form>
        </dialog>
      )}

      {/* 6. System & Workspace Settings Modal */}
      {showSettingsModal && (
        <div className="modal-backdrop" onClick={() => setShowSettingsModal(false)} role="dialog" aria-modal="true">
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <span className="app-icon" aria-hidden="true">⚙️</span>
              <div>
                <h3>MyLog Cockpit Settings</h3>
                <p className="modal-subtitle">Configure environment, AI integrations, and developer preferences</p>
              </div>
            </div>

            <div className="settings-body-grid">
              <div className="settings-item">
                <div className="settings-item-header">
                  <span className="settings-item-title">Developer Identity</span>
                  <span className="settings-item-badge">Local workspace</span>
                </div>
                <div className="settings-item-content">
                  <p className="settings-val-strong">{userEmail}</p>
                  <p className="settings-item-sub">Workspace owner with full administrative and editing permissions.</p>
                </div>
              </div>

              <div className="settings-item">
                <div className="settings-item-header">
                  <span className="settings-item-title">AI &amp; Proposal Engine</span>
                  <span className="settings-item-badge" style={{ background: 'rgba(16, 185, 129, 0.15)', color: '#059669' }}>
                    Active
                  </span>
                </div>
                <div className="settings-item-content">
                  <p className="settings-val-strong">{serverHealth?.model || 'Portfolio simulation'}</p>
                  <p className="settings-item-sub">
                    {serverHealth?.hasApiKey
                      ? 'AI key connected. Ready for daily updates and proposal analysis.'
                      : 'Deterministic local parser drafts reviewable updates for Lilly and Codex workflows without mutating saved state.'}
                  </p>
                </div>
              </div>

              <div className="settings-item">
                <div className="settings-item-header">
                  <span className="settings-item-title">Storage &amp; Persistence</span>
                  <span className="settings-item-badge">Browser LocalStorage</span>
                </div>
                <div className="settings-item-content">
                  <p className="settings-val-strong">Local Portfolio Store</p>
                  <p className="settings-item-sub">Milestones, tasks, decisions, simulated source events, and briefs persist in your browser across reloads.</p>
                </div>
              </div>

              <div className="settings-item">
                <div className="settings-item-header">
                  <span className="settings-item-title">Desktop Application</span>
                </div>
                <div className="settings-item-content">
                  <p className="settings-item-sub">
                    Run MyLog directly as a standalone desktop app or download the Windows installer build.
                  </p>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    style={{ marginTop: '0.4rem' }}
                    onClick={() => {
                      setShowSettingsModal(false)
                      onOpenDownloadModal()
                    }}
                  >
                    Open Desktop App Options
                  </button>
                </div>
              </div>
            </div>

            <div className="modal-actions-row" style={{ marginTop: '0.75rem', justifyContent: 'flex-end' }}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setShowSettingsModal(false)}
              >
                Close Settings
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
