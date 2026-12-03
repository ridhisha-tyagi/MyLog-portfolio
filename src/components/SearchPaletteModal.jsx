import { useEffect, useMemo, useRef, useState } from 'react'
import { projectTasks, WORK_STATES } from '../prototype/workspace'

export function buildSearchIndex(project) {
  if (!project) return []
  const items = []
  for (const task of projectTasks(project)) {
    items.push({
      id: `task-${task.id}`,
      kind: 'Task',
      title: task.title,
      meta: `${WORK_STATES[task.work_status] || (task.completed ? 'Complete' : 'Open')} · ${task.priority || 'normal'} priority`,
      searchText: `${task.title} ${task.description || ''} ${(task.acceptance_criteria || []).join(' ')}`,
      action: { type: 'task', taskId: task.id },
    })
  }
  for (const dec of project.decisions || []) {
    items.push({
      id: `dec-${dec.id}`,
      kind: 'Decision (ADR)',
      title: dec.title,
      meta: `${dec.status || 'active'} · ${dec.date || 'Recent'}`,
      searchText: `${dec.title} ${dec.decision || ''} ${dec.reasoning || ''}`,
      action: { type: 'nav', tab: 'decisions', section: `decision-${dec.id}` },
    })
  }
  for (const session of project.sessions || []) {
    items.push({
      id: `session-${session.id}`,
      kind: 'Coding Session',
      title: session.objective,
      meta: `${session.source || 'session'} · ${session.status || 'recorded'}`,
      searchText: `${session.objective} ${session.completed_work || ''} ${session.remaining_work || ''}`,
      action: { type: 'nav', tab: 'activity', section: `session-${session.id}` },
    })
  }
  for (const note of project.notes || []) {
    items.push({
      id: `note-${note.id}`,
      kind: 'Meeting Note',
      title: note.title,
      meta: `${note.date || 'Recent'} · ${note.participants || 'Notes'}`,
      searchText: `${note.title} ${note.body || ''} ${note.open_questions || ''}`,
      action: { type: 'nav', tab: 'spec', section: note.id },
    })
  }
  for (const doc of project.documents || []) {
    items.push({
      id: `doc-${doc.id}`,
      kind: 'Document',
      title: doc.title,
      meta: `${doc.kind || 'spec'} · ${(doc.revisions || []).length} revision(s)`,
      searchText: `${doc.title} ${(doc.revisions || []).at(-1)?.content || ''}`,
      action: { type: 'nav', tab: 'knowledge', section: 'sample-documents' },
    })
  }
  for (const blocker of project.blockers || []) {
    items.push({
      id: `blk-${blocker.id}`,
      kind: 'Blocker',
      title: blocker.description,
      meta: blocker.resolution_needed || 'Needs resolution',
      searchText: `${blocker.description} ${blocker.resolution_needed || ''}`,
      action: { type: 'nav', tab: 'activity', section: 'sample-evidence-blockers' },
    })
  }
  for (const bug of project.bugs || []) {
    items.push({
      id: `bug-${bug.id}`,
      kind: 'Bug',
      title: bug.title,
      meta: `${bug.status} · ${bug.severity} severity`,
      searchText: `${bug.title} ${bug.steps || ''} ${bug.expected || ''} ${bug.actual || ''}`,
      action: bug.task_id
        ? { type: 'task', taskId: bug.task_id }
        : { type: 'nav', tab: 'plan', section: null },
    })
  }
  return items
}

export default function SearchPaletteModal({ project, open, onClose, onSelectTask, onNavigate }) {
  const [query, setQuery] = useState('')
  const inputRef = useRef(null)
  const index = useMemo(() => buildSearchIndex(project), [project])

  useEffect(() => {
    if (!open) return
    setQuery('')
    const timer = setTimeout(() => inputRef.current?.focus(), 20)
    const onKey = (event) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => {
      clearTimeout(timer)
      window.removeEventListener('keydown', onKey)
    }
  }, [open, onClose])

  if (!open || !project) return null

  const normalized = query.trim().toLowerCase()
  const matches = normalized
    ? index.filter(entry =>
        entry.title.toLowerCase().includes(normalized) ||
        entry.kind.toLowerCase().includes(normalized) ||
        entry.searchText.toLowerCase().includes(normalized))
    : index.slice(0, 12)

  function handleSelect(entry) {
    onClose()
    if (entry.action.type === 'task') onSelectTask(entry.action.taskId)
    else onNavigate(entry.action.tab, entry.action.section)
  }

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label="Search workspace records">
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h3>Search workspace memory</h3>
            <p className="modal-subtitle">Jump to tasks, ADRs, coding sessions, meeting notes, documents, bugs, or blockers.</p>
          </div>
          <button type="button" className="btn btn-secondary btn-sm" onClick={onClose}>Close</button>
        </div>

        <input
          ref={inputRef}
          type="search"
          className="form-input"
          placeholder="Search tasks, ADR decisions, CSV, auth, meetings..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label="Search workspace records"
          onKeyDown={(e) => {
            if (e.key === 'Enter' && matches.length > 0) {
              e.preventDefault()
              handleSelect(matches[0])
            }
          }}
        />

        <div className="search-palette-list" role="list">
          {matches.length === 0 ? (
            <p className="modal-subtitle">No matching records found in {project.name}.</p>
          ) : (
            matches.slice(0, 18).map((entry) => (
              <button
                key={entry.id}
                type="button"
                className="search-palette-item"
                onClick={() => handleSelect(entry)}
              >
                <span className="search-palette-meta">{entry.kind} · {entry.meta}</span>
                <strong>{entry.title}</strong>
              </button>
            ))
          )}
        </div>
        <div className="search-palette-hint">
          <span>Enter opens top match · Esc closes</span>
          <span>{matches.length} match{matches.length === 1 ? '' : 'es'}</span>
        </div>
      </div>
    </div>
  )
}
