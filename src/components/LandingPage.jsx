import { useEffect, useRef, useState } from 'react'
import { SIMULATION_CATALOG } from '../prototype/simulations'

export default function LandingPage({
  projects,
  onSelectProject,
  onCreateProject,
  onImportProject,
  onDeleteProject,
  onRenameProject,
  theme,
  setTheme,
  userEmail = 'Local workspace · authentication not connected',
  onSignOut,
  signingOut,
  serverHealth,
  projectsLoading,
  projectsError,
  onRetryProjects,
  onBackToWelcome,
  openCreateSignal = 0,
  onCreateModalConsumed,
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

  useEffect(() => {
    if (!showSettingsModal) return
    const onKeyDown = (event) => {
      if (event.key === 'Escape') setShowSettingsModal(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [showSettingsModal])

  useEffect(() => {
    if (openCreateSignal > 0) {
      setCreateError('')
      setShowCreateModal(true)
      onCreateModalConsumed?.()
    }
  }, [openCreateSignal, onCreateModalConsumed])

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
    const nextName = editingCardName.trim()
    const current = projects.find(p => p.id === projectId)?.name?.trim() || ''
    if (nextName && nextName !== current) {
      onRenameProject(projectId, nextName)
    }
    setEditingCardId(null)
  }

  return (
    <div className="landing-page-root">
      {/* 1. Global Navigation Bar */}
      <header className="landing-header">
        {onBackToWelcome ? (
          <button
            type="button"
            className="landing-brand-group landing-brand-btn"
            onClick={onBackToWelcome}
            title="Return to Welcome page"
          >
            <span className="sidebar-logo-mark" aria-hidden="true">M</span>
            <h1 className="landing-brand-title">MyLog</h1>
          </button>
        ) : (
          <div className="landing-brand-group">
            <span className="sidebar-logo-mark" aria-hidden="true">M</span>
            <h1 className="landing-brand-title">MyLog</h1>
          </div>
        )}

        <div className="landing-header-actions">
          {onBackToWelcome && (
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={onBackToWelcome}
            >
              ← Welcome
            </button>
          )}
          {onSignOut && <button type="button" className="btn btn-secondary btn-sm" disabled={signingOut} onClick={onSignOut}>{signingOut ? 'Signing out…' : 'Sign out'}</button>}
          <span className="landing-owner-tag" title="Local developer workspace">
            {userEmail}
          </span>

          <div className="landing-theme-picker">
            <select
              value={theme}
              onChange={(e) => setTheme(e.target.value)}
              className="theme-select-input"
              aria-label="Color Theme"
            >
              <option value="sakura-light">Light</option>
              <option value="sakura-dark">Dark</option>
              <option value="sapphire">Sapphire</option>
              <option value="crimson">Crimson</option>
            </select>
          </div>

          <button
            type="button"
            className="landing-icon-only-btn"
            onClick={() => setShowSettingsModal(true)}
            title="Workspace settings"
            aria-label="Settings"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <circle cx="12" cy="12" r="3" />
              <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
            </svg>
          </button>
        </div>
      </header>

      {/* 2. Main Content: Top Hero followed by Workspaces */}
      <main className="landing-main-content">
        <section className="landing-hero-section">
          <div className="hero-welcome">
            <p className="hero-kicker">
              {serverHealth.ready
                ? (serverHealth.model === 'Frontend demo simulation' || serverHealth.model === 'Portfolio simulation'
                    ? 'Development memory cockpit · Local browser persistence'
                    : serverHealth.connected
                      ? (serverHealth.hasApiKey ? 'Connected workspace · AI enabled' : 'Connected workspace · Simulated AI')
                      : 'Server unavailable')
                : 'Initializing workspace…'}
            </p>
            <h2 className="hero-title">Product Development Workspaces</h2>
            <p className="hero-subtext">
              Explore 3 realistic mid-project simulations (a marketing website, a developer CLI tool, and a small-team SaaS product) with step-by-step walkthroughs, or create your own workspace. Ask Lilly anytime to explain project status or draft reviewable edits.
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
              {clients.length > 0 && <label className="toolbar-filter-field"><span>Client or group</span>
                <select className="record-input" value={activeFilter} onChange={event => setClientFilter(event.target.value)}>
                  <option value="">All workspaces</option>
                  <option value="personal">Personal workspaces</option>
                  {clients.map(client => <option key={client} value={`client:${client}`}>{client}</option>)}
                </select>
              </label>}
              <div className="search-box-wrapper">
                <svg className="search-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <circle cx="11" cy="11" r="8" />
                  <path d="m21 21-4.3-4.3" />
                </svg>
                <input
                  type="text"
                  placeholder="Filter workspaces..."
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
              <div className="empty-icon" aria-hidden="true">
                <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z" />
                </svg>
              </div>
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
                      <div className="project-card-kickers">
                        {SIMULATION_CATALOG[project.id]?.startHere && (
                          <span className="start-here-label">Start here</span>
                        )}
                        <span className="project-card-kicker">
                          {SIMULATION_CATALOG[project.id]?.badge || project.phase || 'Workspace'}
                        </span>
                      </div>
                      <div className="project-card-actions" onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          className="card-mini-btn"
                          title="Rename workspace"
                          aria-label={`Rename ${project.name}`}
                          onClick={() => {
                            setEditingCardId(project.id)
                            setEditingCardName(project.name)
                          }}
                        >
                          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z" />
                          </svg>
                        </button>
                        <button
                          type="button"
                          className="card-mini-btn danger"
                          title="Delete workspace"
                          aria-label={`Delete ${project.name}`}
                          onClick={() => onDeleteProject(project)}
                        >
                          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <path d="M3 6h18" />
                            <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
                            <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
                          </svg>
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
                        {SIMULATION_CATALOG[project.id]?.intro || project.description || 'Living development workspace and AI documentation context.'}
                      </p>
                      {(SIMULATION_CATALOG[project.id]?.tryPrompt || project.client?.trim()) && (
                        <p className="project-card-highlights">
                          {SIMULATION_CATALOG[project.id]
                            ? <><strong>Try:</strong> {SIMULATION_CATALOG[project.id].tryPrompt}</>
                            : project.client.trim()}
                        </p>
                      )}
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
                    <div className="project-card-footer project-card-footer-actions">
                      {SIMULATION_CATALOG[project.id] && (
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => onSelectProject(project.id, { startTour: true })}
                        >
                          Guided tour
                        </button>
                      )}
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
              <div className="modal-actions-row">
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
              <span className="app-icon" aria-hidden="true">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="3" />
                  <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
                </svg>
              </span>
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
                  <span className="settings-item-badge is-active">
                    Active
                  </span>
                </div>
                <div className="settings-item-content">
                  <p className="settings-val-strong">{serverHealth?.model || 'Frontend demo simulation'}</p>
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
                  <p className="settings-val-strong">Local Browser Store</p>
                  <p className="settings-item-sub">Milestones, tasks, decisions, simulated source events, and briefs persist in your browser across reloads.</p>
                </div>
              </div>

            </div>

            <div className="modal-actions-row">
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
