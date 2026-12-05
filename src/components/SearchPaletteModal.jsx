import { useEffect, useMemo, useRef, useState } from 'react'
import { buildSearchIndex } from '../prototype/search'

export { buildSearchIndex }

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
