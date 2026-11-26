import { useEffect } from 'react'

// Register dirty forms with the workspace's explicit stay/discard navigation gate.
export function useDraftGuard(dirty, discard) {
  useEffect(() => {
    if (!dirty) return
    const block = event => event.detail.discards.push(discard)
    const unload = event => { event.preventDefault(); event.returnValue = '' }
    document.addEventListener('mylog:before-navigate', block)
    window.addEventListener('beforeunload', unload)
    return () => { document.removeEventListener('mylog:before-navigate', block); window.removeEventListener('beforeunload', unload) }
  }, [dirty, discard])
}

export function collectUnsavedDiscards() {
  const detail = { discards: [] }
  document.dispatchEvent(new CustomEvent('mylog:before-navigate', { detail }))
  return detail.discards
}

export function taskDraft(task) {
  return { title: task.title, description: task.description || '', acceptance_criteria: (task.acceptance_criteria || []).join('\n'), priority: task.priority || 'normal', due_date: task.due_date || '', work_status: task.work_status || (task.completed ? 'reported_done' : 'planned'), dependencies: task.dependencies || [] }
}

export function briefDraft(project) {
  return { description: project.description || '', client: project.client || '', phase: project.phase || '', problem: project.problem || '', target_user: project.target_user || '', outcome: project.outcome || '', open_questions: (project.open_questions || []).join('\n') }
}
