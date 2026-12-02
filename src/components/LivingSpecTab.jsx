import { useState } from 'react'
import MeetingNotes from './MeetingNotes'
import { useDraftGuard } from '../utils/draftGuard'
import { canSavePlanningFields } from '../utils/planningCapabilities'

export default function LivingSpecTab(props) {
  return props.currentProject.isPrototype ? <SampleLivingSpec {...props} /> : <SavedKnowledge {...props} />
}

const scopeFields = [
  ['In scope', 'inScope'],
  ['Out of scope', 'outOfScope'],
  ['Constraints', 'rules'],
]

function SavedKnowledge({ currentProject, onNavigate, onSaveBrief }) {
  const [draft, setDraft] = useState(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const canEdit = canSavePlanningFields(currentProject, 'editableScope')
  const saved = Object.fromEntries(scopeFields.map(([, field]) =>
    [field, Array.isArray(currentProject[field]) ? currentProject[field].join('\n') : '']))
  useDraftGuard(draft !== null && !scopeFields.every(([, field]) => draft[field] === saved[field]), () => setDraft(null))

  async function saveScope(event) {
    event.preventDefault()
    if (!draft || !canEdit || saving) return
    setSaving(true)
    setError('')
    try {
      const changes = Object.fromEntries(scopeFields.map(([, field]) =>
        [field, draft[field].split('\n').map(line => line.trim()).filter(Boolean)]))
      await onSaveBrief(changes)
      setDraft(null)
      setNotice('Scope and constraints saved.')
    } catch (saveError) {
      setError(saveError.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <section id="knowledge-definition" className="tab-pane prototype-panel" aria-label="Saved project knowledge">
      <span className="spec-tag">SAVED PROJECT KNOWLEDGE</span>
      <h2>Project brief</h2>
      <p>{currentProject.description || 'Add a project summary in Overview.'}</p>
      <button type="button" className="btn btn-secondary" onClick={() => onNavigate('overview')}>Open Overview to edit</button>
      <h3>Scope and constraints</h3>
      {!draft && scopeFields.map(([label, field]) => {
        const items = currentProject[field]
        return (
        <div key={label}>
          <h4>{label}</h4>
          {Array.isArray(items)
            ? items.length ? <ul>{items.map((item, index) => <li key={index}>{item}</li>)}</ul> : <p>None recorded.</p>
            : <p>Saved {label.toLowerCase()} fields are unavailable for this project.</p>}
        </div>
        )
      })}
      {canEdit && !draft && <button type="button" className="btn btn-secondary" onClick={() => {
        setDraft(saved)
        setNotice('')
        setError('')
      }}>Edit scope and constraints</button>}
      {canEdit && draft && <form className="prototype-form" onSubmit={saveScope}>
        {scopeFields.map(([label, field]) => <label key={field}>{label} (one entry per line)
          <textarea rows={3} value={draft[field]} readOnly={saving} onChange={event => setDraft({ ...draft, [field]: event.target.value })} />
        </label>)}
        {error && <p role="alert">{error}</p>}
        <div className="prototype-inline-actions">
          <button className="btn btn-primary" disabled={saving}>{saving ? 'Saving…' : 'Save scope and constraints'}</button>
          <button type="button" className="btn btn-secondary" disabled={saving} onClick={() => setDraft(null)}>Cancel</button>
        </div>
      </form>}
      {notice && <p role="status">{notice}</p>}
    </section>
  )
}

function SampleLivingSpec({
  currentProject,
  projectDescInput,
  setProjectDescInput,
  handleCommitProjectDescription,
  onScopeChange,
  onSaveBrief,
  onFollowupChange,
  sourceNoteId,
  onOpenTask,
  onNavigate,
  section = 'all',
}) {
  const inScopeItems = Array.isArray(currentProject?.inScope) ? currentProject.inScope : []
  const [newInScope, setNewInScope] = useState('')

  const outOfScopeItems = Array.isArray(currentProject?.outOfScope) ? currentProject.outOfScope : []
  const [newOutOfScope, setNewOutOfScope] = useState('')

  const techRules = Array.isArray(currentProject?.rules) ? currentProject.rules : []
  const [newRule, setNewRule] = useState('')
  const [copyNotice, setCopyNotice] = useState(false)

  function addInScope(e) {
    e.preventDefault()
    if (!newInScope.trim()) return
    const items = [...inScopeItems, newInScope.trim()]
    onScopeChange?.({ inScope: items })
    setNewInScope('')
  }

  function removeInScope(idx) {
    const items = inScopeItems.filter((_, i) => i !== idx)
    onScopeChange?.({ inScope: items })
  }

  function addOutOfScope(e) {
    e.preventDefault()
    if (!newOutOfScope.trim()) return
    const items = [...outOfScopeItems, newOutOfScope.trim()]
    onScopeChange?.({ outOfScope: items })
    setNewOutOfScope('')
  }

  function removeOutOfScope(idx) {
    const items = outOfScopeItems.filter((_, i) => i !== idx)
    onScopeChange?.({ outOfScope: items })
  }

  function addRule(e) {
    e.preventDefault()
    if (!newRule.trim()) return
    const items = [...techRules, newRule.trim()]
    onScopeChange?.({ rules: items })
    setNewRule('')
  }

  function removeRule(idx) {
    const items = techRules.filter((_, i) => i !== idx)
    onScopeChange?.({ rules: items })
  }

  function handleCopySpecPrompt() {
    const text = `PROJECT SPECIFICATION: ${currentProject.name}
${currentProject.isPrototype ? currentProject.description : projectDescInput}

PROBLEM: ${currentProject.problem || 'Not defined yet'}
INTENDED USER: ${currentProject.target_user || 'Not defined yet'}
DESIRED OUTCOME: ${currentProject.outcome || 'Not defined yet'}

IN-SCOPE:
${inScopeItems.map((s) => `- ${s}`).join('\n') || '- None recorded yet'}

STRICT NON-GOALS (OUT-OF-SCOPE):
${outOfScopeItems.map((s) => `- ${s}`).join('\n') || '- None recorded yet'}

TECHNICAL RULES:
${techRules.map((r, i) => `${i + 1}. ${r}`).join('\n') || '1. None recorded yet'}
`
    navigator.clipboard?.writeText(text).then(() => {
      setCopyNotice(true)
      setTimeout(() => setCopyNotice(false), 2000)
    }).catch(() => {})
  }

  return (
    <div className="tab-pane living-spec-pane">
      {currentProject.isPrototype && <p>Current definition and scope. Edit the project summary, audience and outcome from Overview; approved documents are reviewed snapshots.</p>}
      {currentProject.isPrototype && section === 'all' && <MeetingNotes sourceNoteId={sourceNoteId} project={currentProject} onChange={onFollowupChange} onOpenTask={onOpenTask}/>}
      {/* Pane Banner */}
      <div id="knowledge-definition" className="spec-banner">
        <div>
          <span className="spec-tag">SINGLE SOURCE OF TRUTH</span>
          <h2>Product Definition & Scope Guard</h2>
          <p className="spec-sub">
            The canonical definition of your product. Your AI assistants will read this to prevent scope creep and architectural drift.
          </p>
        </div>
        <button
          type="button"
          className="btn-spec-action"
          onClick={handleCopySpecPrompt}
          title="Copy formatted specification to clipboard"
        >
          <span>{copyNotice ? '✓ Copied to Clipboard!' : '📋 Copy Spec for AI'}</span>
        </button>
      </div>

      {/* Product Summary / Objective */}
      <div className="spec-card">
        <div className="spec-card-head">
          <h3>1. Executive Summary &amp; Vision</h3>
          <button type="button" className="btn btn-secondary" onClick={() => onNavigate?.('overview')}>Edit brief in Overview</button>
        </div>
        <textarea
          className="spec-textarea"
          rows={3}
          readOnly={currentProject.isPrototype}
          value={currentProject.isPrototype ? (currentProject.description || '') : projectDescInput}
          onChange={(e) => setProjectDescInput(e.target.value)}
          onBlur={() => handleCommitProjectDescription(projectDescInput)}
          placeholder="Describe the product definition, target user problem, and core value proposition…"
        />
        <dl className="prototype-definition" style={{ marginTop: '12px' }}>
          <dt>Problem</dt>
          <dd>{currentProject.problem || 'Not defined yet — edit the brief in Overview.'}</dd>
          <dt>Intended user</dt>
          <dd>{currentProject.target_user || 'Not defined yet — edit the brief in Overview.'}</dd>
          <dt>Desired outcome</dt>
          <dd>{currentProject.outcome || 'Not defined yet — edit the brief in Overview.'}</dd>
        </dl>
      </div>

      {/* Scope Boundaries: In-Scope vs Out-of-Scope */}
      <div className="spec-grid-two">
        {/* In-Scope */}
        <div className="spec-card scope-in">
          <div className="spec-card-head">
            <div className="spec-title-with-badge">
              <span className="status-indicator-dot green" aria-hidden="true"></span>
              <h3>2. In-Scope (Current Milestone)</h3>
            </div>
            <span className="spec-counter">{inScopeItems.length} items</span>
          </div>
          <p className="spec-desc-sub">Features and behaviors explicitly approved for execution.</p>

          <ul className="spec-list">
            {inScopeItems.map((item, idx) => (
              <li key={idx} className="spec-list-item">
                <span className="spec-check">✓</span>
                <span className="spec-item-text">{item}</span>
                <button
                  type="button"
                  className="spec-item-del"
                  onClick={() => removeInScope(idx)}
                  title="Remove from in-scope"
                >
                  ×
                </button>
              </li>
            ))}
          </ul>

          <form onSubmit={addInScope} className="spec-add-form">
            <input
              className="spec-input"
              placeholder="+ Add approved feature…"
              value={newInScope}
              onChange={(e) => setNewInScope(e.target.value)}
            />
            {newInScope.trim() && (
              <button type="submit" className="btn-mini-save">
                Add
              </button>
            )}
          </form>
        </div>

        {/* Out-of-Scope (Strict Non-Goals) */}
        <div className="spec-card scope-out">
          <div className="spec-card-head">
            <div className="spec-title-with-badge">
              <span className="status-indicator-dot red" aria-hidden="true"></span>
              <h3>3. Out-of-Scope (Strict Non-Goals)</h3>
            </div>
            <span className="spec-counter">{outOfScopeItems.length} items</span>
          </div>
          <p className="spec-desc-sub">Explicit boundaries to prevent the AI from generating unwanted modules.</p>

          <ul className="spec-list">
            {outOfScopeItems.map((item, idx) => (
              <li key={idx} className="spec-list-item">
                <span className="spec-cross">✕</span>
                <span className="spec-item-text">{item}</span>
                <button
                  type="button"
                  className="spec-item-del"
                  onClick={() => removeOutOfScope(idx)}
                  title="Remove non-goal"
                >
                  ×
                </button>
              </li>
            ))}
          </ul>

          <form onSubmit={addOutOfScope} className="spec-add-form">
            <input
              className="spec-input"
              placeholder="+ Add non-goal boundary…"
              value={newOutOfScope}
              onChange={(e) => setNewOutOfScope(e.target.value)}
            />
            {newOutOfScope.trim() && (
              <button type="submit" className="btn-mini-save">
                Add
              </button>
            )}
          </form>
        </div>
      </div>

      {/* Technical Rules & Architecture Guardrails */}
      <div className="spec-card">
        <div className="spec-card-head">
          <h3>4. Technical Architecture Rules & Constraints</h3>
          <span className="spec-counter">{techRules.length} rules</span>
        </div>
        <p className="spec-desc-sub">Coding conventions, library constraints, and engineering invariants.</p>

        <ul className="spec-list">
          {techRules.map((rule, idx) => (
            <li key={idx} className="spec-list-item">
              <span className="spec-rule-index">#{idx + 1}</span>
              <span className="spec-item-text">{rule}</span>
              <button
                type="button"
                className="spec-item-del"
                onClick={() => removeRule(idx)}
                title="Remove rule"
              >
                ×
              </button>
            </li>
          ))}
        </ul>

        <form onSubmit={addRule} className="spec-add-form">
          <input
            className="spec-input"
            placeholder="+ Add architecture rule (e.g., MyLog never edits connected repo files)…"
            value={newRule}
            onChange={(e) => setNewRule(e.target.value)}
          />
          {newRule.trim() && (
            <button type="submit" className="btn-mini-save">
              Add Rule
            </button>
          )}
        </form>
      </div>
    </div>
  )
}
