import { useState } from 'react'
import {
  generateCursorRules,
  generateClaudeMd,
  generateAgentsMd,
  generatePrd,
  generateDecisionsMarkdown,
  generateTaskHandoff,
} from '../utils/artifactGenerators'

export function TaskContext({ currentProject, taskId }) {
  const tasks = (currentProject.stages || []).flatMap(stage => stage.milestones.flatMap(milestone => milestone.tasks))
  const [selectedId, setSelectedId] = useState(taskId || tasks[0]?.id || '')
  const [target, setTarget] = useState('Codex')
  const [status, setStatus] = useState('')
  const requestedId = taskId || selectedId
  const id = tasks.some(task => task.id === requestedId) ? requestedId : taskId ? undefined : tasks[0]?.id
  const content = generateTaskHandoff(currentProject, id, target)
  return <section id={taskId ? undefined : 'task-handoff'} className="prototype-panel prototype-followup" aria-label="Task context and handoff">
    <div><span className="spec-tag">{currentProject.isPrototype ? 'MANUAL HANDOFF · SAMPLE CONTEXT' : 'MANUAL HANDOFF · SAVED CONTEXT'}</span><h3>Resume work with context</h3></div>
    <p>Choose a task, then preview, copy, or download Markdown for Codex or AI Studio.</p>
    {!id && <p role="status">Add a task in Plan to export a task handoff.</p>}
    <div className="prototype-form prototype-form-grid">{!taskId && <label>Task<select value={id || ''} onChange={event => { setSelectedId(event.target.value); setStatus('') }}>{tasks.map(task => <option key={task.id} value={task.id}>{task.title}</option>)}</select></label>}<label>Handoff destination<select value={target} onChange={event => { setTarget(event.target.value); setStatus('') }}><option>Codex</option><option>AI Studio</option></select></label></div>
    <details><summary>Preview current handoff Markdown</summary><pre className="prototype-context-preview">{content}</pre></details>
    <div className="prototype-inline-actions"><button className="btn btn-secondary" disabled={!id} onClick={async () => { try { await navigator.clipboard.writeText(content); setStatus('Handoff copied. Paste it into your coding conversation manually.') } catch { setStatus('Clipboard unavailable. Download the Markdown or select text in the preview.') } }}>Copy handoff</button><button className="btn btn-primary" disabled={!id} onClick={() => { try { const url = URL.createObjectURL(new Blob([content], { type: 'text/markdown;charset=utf-8' })); const link = document.createElement('a'); link.href = url; link.download = `mylog-${target === 'Codex' ? 'codex' : 'ai-studio'}-${id}.md`; document.body.appendChild(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000); setStatus('Markdown download requested.') } catch { setStatus('Download unavailable. Select and copy the preview text.') } }}>Download Markdown</button></div>
    <p role="status">{status}</p>
  </section>
}

export default function ArtifactsTab({ currentProject }) {
  const [selectedArtifact, setSelectedArtifact] = useState('cursor')
  const [copyStatus, setCopyStatus] = useState(false)

  if (currentProject.isPrototype) return <TaskContext currentProject={currentProject}/>

  const artifacts = [
    {
      id: 'cursor',
      filename: '.cursorrules',
      label: 'Cursor Rules',
      target: 'Cursor IDE',
      icon: '⚡',
      description: 'Place in project root. Forces Cursor AI to respect scope boundaries and architecture rules.',
      getContent: () => generateCursorRules(currentProject),
    },
    {
      id: 'claude',
      filename: 'CLAUDE.md',
      label: 'Claude Guidelines',
      target: 'Claude Desktop / Claude Code',
      icon: '🧠',
      description: 'Place in project root. Claude reads this automatically on startup for memory and context.',
      getContent: () => generateClaudeMd(currentProject),
    },
    {
      id: 'agents',
      filename: 'AGENTS.md',
      label: 'Autonomous Agents',
      target: 'Windsurf / Copilot / OpenHands',
      icon: '🤖',
      description: 'Standard prompt file for autonomous coding agents and background CI builders.',
      getContent: () => generateAgentsMd(currentProject),
    },
    {
      id: 'prd',
      filename: 'PRD.md',
      label: 'Product Spec (PRD)',
      target: 'Product & Engineering',
      icon: '📋',
      description: 'Living Product Requirements Document capturing executive summary, scope, and milestones.',
      getContent: () => generatePrd(currentProject),
    },
    {
      id: 'decisions',
      filename: 'DECISIONS.md',
      label: 'Decision Ledger (ADR)',
      target: 'Architecture Documentation',
      icon: '⚖️',
      description: 'Formal Architecture Decision Records log tracking why decisions were made.',
      getContent: () => generateDecisionsMarkdown(currentProject),
    },
  ]

  const active = artifacts.find((a) => a.id === selectedArtifact) || artifacts[0]
  const content = active.getContent()

  function handleCopy() {
    navigator.clipboard.writeText(content).then(() => {
      setCopyStatus(true)
      setTimeout(() => setCopyStatus(false), 2000)
    })
  }

  function handleDownload() {
    const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = active.filename
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
  }

  return (
    <div className="tab-pane artifacts-pane">
      {/* Pane Banner */}
      <div className="ledger-header">
        <div>
          <span className="spec-tag">PLUG-IN ARTIFACTS</span>
          <h2>AI Tool Connectors & Exportable Artifacts</h2>
          <p className="spec-sub">
            Plug your living product specs directly into your AI editor. Updated in real time as your project evolves.
          </p>
        </div>
      </div>

      {/* Artifact Selector Tabs */}
      <div className="artifact-selector-grid">
        {artifacts.map((art) => {
          const isSelected = art.id === selectedArtifact
          return (
            <button
              key={art.id}
              type="button"
              className={`artifact-selector-card ${isSelected ? 'active' : ''}`}
              onClick={() => setSelectedArtifact(art.id)}
            >
              <div className="art-card-top">
                <span className="art-icon" aria-hidden="true">{art.icon}</span>
                <span className="art-filename">{art.filename}</span>
              </div>
              <span className="art-label">{art.label}</span>
              <span className="art-target">{art.target}</span>
            </button>
          )
        })}
      </div>

      {/* Active Artifact Preview & Actions */}
      <div className="artifact-preview-card">
        <div className="artifact-preview-header">
          <div className="art-meta-left">
            <span className="art-file-chip">{active.filename}</span>
            <span className="art-info-sub">{active.description}</span>
          </div>
          <div className="art-actions-right">
            <button
              type="button"
              className="btn-spec-action"
              onClick={handleCopy}
              title="Copy to clipboard"
            >
              <span>{copyStatus ? '✓ Copied!' : '📋 Copy Content'}</span>
            </button>
            <button
              type="button"
              className="btn-spec-action primary"
              onClick={handleDownload}
              title={`Download ${active.filename}`}
            >
              <span>⬇️ Download {active.filename}</span>
            </button>
          </div>
        </div>

        {/* Code Content Box */}
        <div className="artifact-code-viewport">
          <pre className="artifact-pre">
            <code>{content}</code>
          </pre>
        </div>
      </div>
    </div>
  )
}
