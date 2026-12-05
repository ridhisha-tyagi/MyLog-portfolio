import { useState } from 'react'
import { SIMULATION_CATALOG } from '../prototype/simulations'

const WORKFLOW_STAGES = [
  {
    num: '01',
    area: 'Knowledge & Scope',
    title: 'Lock scope, decisions, and non-goals alongside code',
    body: 'Keep your living project brief, In/Out-of-Scope boundaries, and Architecture Decision Records (ADRs) together so rules stay visible across coding sessions.',
    detail: 'Replaces scattered design chats with versioned records.',
  },
  {
    num: '02',
    area: 'Plan & Activity',
    title: 'Verify AI agent claims against real checks',
    body: 'Compare what Codex or Claude reported against actual commits, failing tests, and criterion checks. Earlier failures stay preserved as stale evidence when a fix lands.',
    detail: 'Prevents premature "done" claims from slipping into release.',
  },
  {
    num: '03',
    area: 'Review & Handoff',
    title: 'Approve edits safely and resume without drift',
    body: 'Every change proposed by Lilly, Codex, or meeting notes waits in your Review inbox. Export clean .cursorrules, CLAUDE.md, or AGENTS.md files before closing.',
    detail: 'Human sign-off stays separate from test execution.',
  },
]

export default function WelcomePage({
  projects = [],
  projectsLoading = false,
  onStartWalkthrough,
  onEnterWorkspaces,
  onCreateWorkspace,
  onSelectProject,
  onOpenLilly,
  theme,
  setTheme,
  serverHealth,
}) {
  const [previewState, setPreviewState] = useState('conflict')

  const featuredProjects = projects.filter((p) => SIMULATION_CATALOG[p.id])
  const customProjects = projects.filter((p) => !SIMULATION_CATALOG[p.id])
  const startHereProject = featuredProjects.find((p) => SIMULATION_CATALOG[p.id]?.startHere) || featuredProjects[0] || projects[0]

  return (
    <div className="welcome-page-root">
      {/* 1. Single-Row Front-Door Navigation */}
      <header className="landing-header welcome-header">
        <div className="landing-brand-group">
          <span className="sidebar-logo-mark" aria-hidden="true">M</span>
          <span className="landing-brand-title">MyLog</span>
        </div>

        <nav className="welcome-top-nav" aria-label="Welcome navigation">
          <a href="#welcome-loop" className="welcome-nav-link">How it works</a>
          <a href="#welcome-paths" className="welcome-nav-link">Simulations</a>
          <button type="button" className="welcome-nav-link" onClick={onOpenLilly}>
            Ask Lilly
          </button>
        </nav>

        <div className="landing-header-actions">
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
            className="btn btn-primary btn-sm welcome-header-cta"
            onClick={onEnterWorkspaces}
          >
            Workspaces →
          </button>
        </div>
      </header>

      <main className="welcome-main">
        {/* 2. Hero Split: Proposition + Interactive Claim-vs-Proof Preview */}
        <section className="welcome-hero" aria-labelledby="welcome-hero-title">
          <div className="welcome-hero-copy">
            <p className="hero-kicker">
              {serverHealth?.ready
                ? 'Development memory cockpit · Browser-local interactive demo'
                : 'Development memory cockpit'}
            </p>
            <h1 id="welcome-hero-title" className="welcome-hero-title">
              Keep plans, decisions, and agent proof in one place.
            </h1>
            <p className="welcome-hero-subtext">
              MyLog gives solo builders and small teams a shared source of truth alongside AI coding tools—connecting your scope, ADRs, roadmap tasks, and real verification checks so every session resumes cleanly.
            </p>

            <div className="welcome-hero-actions">
              <button
                type="button"
                className="btn btn-primary welcome-cta-primary"
                onClick={() => {
                  if (startHereProject) onStartWalkthrough(startHereProject.id)
                  else onEnterWorkspaces()
                }}
              >
                Start guided walkthrough
              </button>
              <button
                type="button"
                className="btn btn-secondary welcome-cta-secondary"
                onClick={onEnterWorkspaces}
              >
                Browse all workspaces →
              </button>
              <button
                type="button"
                className="welcome-text-action"
                onClick={onCreateWorkspace}
              >
                Create your own workspace
              </button>
            </div>

            <dl className="welcome-hero-facts">
              <div>
                <dt>3 Simulations</dt>
                <dd>Preloaded mid-build scenarios to test right away</dd>
              </div>
              <div>
                <dt>Human Review Gate</dt>
                <dd>Nothing mutates plans until you approve it</dd>
              </div>
              <div>
                <dt>Lilly Built In</dt>
                <dd>Ask status questions or draft edits from any screen</dd>
              </div>
            </dl>
          </div>

          <div className="welcome-hero-visual" aria-label="Interactive claim versus verification preview">
            <div className="welcome-preview-card">
              <div className="welcome-preview-top">
                <div className="welcome-preview-identity">
                  <span className="welcome-preview-repo">Northstar Launch · feat/waitlist-nav</span>
                  <span className="welcome-preview-commit">
                    {previewState === 'conflict' ? 'commit web-81f3d2a' : 'commit web-94a1f0c'}
                  </span>
                </div>
                <div className="welcome-preview-switch" role="group" aria-label="Preview verification state">
                  <button
                    type="button"
                    className={`welcome-switch-btn ${previewState === 'conflict' ? 'is-active' : ''}`}
                    aria-pressed={previewState === 'conflict'}
                    onClick={() => setPreviewState('conflict')}
                  >
                    Conflict caught
                  </button>
                  <button
                    type="button"
                    className={`welcome-switch-btn ${previewState === 'verified' ? 'is-active' : ''}`}
                    aria-pressed={previewState === 'verified'}
                    onClick={() => setPreviewState('verified')}
                  >
                    Fixed & verified
                  </button>
                </div>
              </div>

              <div className="welcome-preview-task">
                <span className="welcome-preview-kicker">Active task</span>
                <strong>Wire waitlist signup form &amp; mobile navigation drawer</strong>
              </div>

              <div className="welcome-preview-compare">
                <div className="welcome-evidence-box">
                  <span className="welcome-evidence-label">
                    {previewState === 'conflict' ? 'AI agent report' : 'Earlier run preserved'}
                  </span>
                  <p className="welcome-evidence-title">
                    {previewState === 'conflict'
                      ? 'Codex reported work complete'
                      : 'web-81f3d2a logged as stale failure'}
                  </p>
                  <p className="welcome-evidence-note">
                    {previewState === 'conflict'
                      ? 'Waitlist endpoint & drawer markup marked done by agent.'
                      : 'History keeps prior Escape failure visible for audit.'}
                  </p>
                </div>

                <div className={`welcome-evidence-box ${previewState === 'conflict' ? 'is-danger' : 'is-ok'}`}>
                  <span className="welcome-evidence-label">
                    {previewState === 'conflict' ? 'Verification check' : 'Latest verification'}
                  </span>
                  <p className="welcome-evidence-title">
                    {previewState === 'conflict'
                      ? 'Failed · mobile-nav.spec.js'
                      : 'Passed · mobile-nav.spec.js'}
                  </p>
                  <p className="welcome-evidence-note">
                    {previewState === 'conflict'
                      ? 'Escape key did not close drawer or restore focus.'
                      : 'Keydown handler closes drawer and returns toggle focus.'}
                  </p>
                </div>
              </div>

              <div className="welcome-preview-gate">
                <div>
                  <span className="welcome-preview-kicker">Owner acceptance gate</span>
                  <strong>
                    {previewState === 'conflict'
                      ? 'Held in Reported done — blocked from Accepted complete'
                      : 'Ready for human sign-off · Handoff exports synced'}
                  </strong>
                </div>
                <span className={`welcome-gate-tag ${previewState === 'conflict' ? 'is-danger' : 'is-ok'}`}>
                  {previewState === 'conflict' ? 'Action required' : 'Ready to sign off'}
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* 3. Editorial 3-Step Loop */}
        <section id="welcome-loop" className="welcome-section" aria-labelledby="welcome-loop-heading">
          <div className="welcome-section-head">
            <p className="hero-kicker">How MyLog works</p>
            <h2 id="welcome-loop-heading" className="welcome-section-title">
              From mid-build drift to clean session handoffs
            </h2>
          </div>

          <div className="welcome-loop-grid">
            {WORKFLOW_STAGES.map((stage, index) => (
              <article
                key={stage.num}
                className={`welcome-loop-card ${index === 0 ? 'is-featured' : ''}`}
              >
                <div className="welcome-loop-card-top">
                  <span className="welcome-loop-num">{stage.num}</span>
                  <span className="welcome-loop-area">{stage.area}</span>
                </div>
                <h3>{stage.title}</h3>
                <p>{stage.body}</p>
                <span className="welcome-loop-detail">{stage.detail}</span>
              </article>
            ))}
          </div>
        </section>

        {/* 4. Choose a Starting Path */}
        <section id="welcome-paths" className="welcome-section" aria-labelledby="welcome-paths-heading">
          <div className="welcome-section-head welcome-paths-head">
            <div>
              <p className="hero-kicker">Interactive workspaces</p>
              <h2 id="welcome-paths-heading" className="welcome-section-title">
                Choose a mid-project simulation or start fresh
              </h2>
            </div>
            <button type="button" className="btn btn-secondary" onClick={onEnterWorkspaces}>
              View directory ({projects.length})
            </button>
          </div>

          {projectsLoading ? (
            <p role="status" className="welcome-loading-note">Loading sample workspaces…</p>
          ) : (
            <div className="welcome-paths-grid">
              {featuredProjects.map((project) => {
                const meta = SIMULATION_CATALOG[project.id]
                const stages = project.stages || []
                const completedCount = project.completed_stages ?? stages.filter((s) => s.complete).length
                const totalCount = project.total_stages ?? stages.length
                const decisionsCount = project.decisions?.length || 0

                return (
                  <article key={project.id} className="welcome-path-card">
                    <div className="welcome-path-top">
                      <div className="project-card-kickers">
                        {meta?.startHere && <span className="start-here-label">Start here</span>}
                        <span className="project-card-kicker">{meta?.badge || project.phase}</span>
                      </div>
                      <span className="welcome-path-stats">
                        {completedCount}/{totalCount} stages · {decisionsCount} ADRs
                      </span>
                    </div>

                    <h3>{project.name}</h3>
                    <p className="welcome-path-intro">{meta?.intro || project.description}</p>
                    {meta?.tryPrompt && (
                      <p className="welcome-path-try">
                        <strong>Journey:</strong> {meta.tryPrompt}
                      </p>
                    )}

                    <div className="welcome-path-actions">
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => onSelectProject(project.id, { startTour: true })}
                      >
                        Guided tour
                      </button>
                      <button
                        type="button"
                        className="btn-enter-workspace"
                        aria-label={`Open project: ${project.name}`}
                        onClick={() => onSelectProject(project.id)}
                      >
                        <span>Open workspace</span>
                        <span className="arrow-icon">→</span>
                      </button>
                    </div>
                  </article>
                )
              })}
            </div>
          )}

          <div className="welcome-custom-strip">
            <div className="welcome-custom-copy">
              <strong>
                {customProjects.length > 0
                  ? `Your workspaces (${customProjects.length})`
                  : 'Want to model your own project instead?'}
              </strong>
              <p>
                {customProjects.length > 0
                  ? 'Jump back into a workspace you created or open the directory to filter, import JSON, or start another.'
                  : 'Create a blank workspace, pick a SaaS/CLI/Browser Extension starter template, or import an exported JSON workspace in the directory.'}
              </p>
              {customProjects.length > 0 && (
                <div className="welcome-custom-list">
                  {customProjects.slice(0, 4).map((proj) => (
                    <button
                      key={proj.id}
                      type="button"
                      className="btn btn-secondary btn-sm"
                      aria-label={`Open project: ${proj.name}`}
                      onClick={() => onSelectProject(proj.id)}
                    >
                      {proj.name} →
                    </button>
                  ))}
                </div>
              )}
            </div>
            <div className="welcome-custom-actions">
              <button type="button" className="btn btn-primary" onClick={onCreateWorkspace}>
                Create project
              </button>
              <button type="button" className="btn btn-secondary" onClick={onEnterWorkspaces}>
                Open Workspaces Directory
              </button>
            </div>
          </div>
        </section>
      </main>

      <footer className="landing-footer" aria-label="MyLog welcome footer">
        <div className="landing-footer-inner">
          <div className="landing-footer-grid">
            <div className="landing-footer-brand">
              <strong>MyLog</strong>
              <p>Development memory and living project cockpit for solo builders and small teams working alongside AI coding tools.</p>
            </div>

            <div className="landing-footer-col">
              <h4>Start exploring</h4>
              <ul>
                {startHereProject && (
                  <li>
                    <button
                      type="button"
                      className="landing-footer-link"
                      onClick={() => onStartWalkthrough(startHereProject.id)}
                    >
                      Start guided walkthrough
                    </button>
                  </li>
                )}
                <li>
                  <button type="button" className="landing-footer-link" onClick={onEnterWorkspaces}>
                    Browse Workspaces Directory
                  </button>
                </li>
                <li>
                  <button type="button" className="landing-footer-link" onClick={onOpenLilly}>
                    Ask Lilly what MyLog does
                  </button>
                </li>
              </ul>
            </div>

            <div className="landing-footer-col">
              <h4>Local &amp; safe</h4>
              <p>All workspaces, edits, commits, checks, and agent proposals live cleanly in your browser storage without modifying repository files.</p>
            </div>
          </div>

          <div className="landing-footer-bottom">
            <span>MyLog · Development Memory Cockpit</span>
            <span>Uses your selected theme across Welcome, Directory, and Cockpit views</span>
          </div>
        </div>
      </footer>
    </div>
  )
}
