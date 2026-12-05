import { projectTasks, WORK_STATES } from './workspace.js'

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
      meta: `${session.agent || session.source || 'session'} · ${session.status || 'recorded'}${session.reported_work ? ` · ${session.reported_work}` : ''}`,
      searchText: `${session.objective} ${session.reported_work || ''} ${session.completed_work || ''} ${session.discoveries || ''} ${session.blockers || ''} ${session.remaining_work || ''} ${session.agent || ''}`,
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
      action: { type: 'nav', tab: 'spec', section: `meeting-${note.id}` },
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
        : { type: 'nav', tab: 'plan', section: 'plan-bugs-queue' },
    })
  }
  return items
}
