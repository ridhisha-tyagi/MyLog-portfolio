import { currentRevision, documentFreshness } from './documents.js'

export const SHARE_WORK_LABELS = { planned: 'Not started', in_progress: 'In progress', blocked: 'Blocked', reported_done: 'Reported complete', accepted_done: 'Accepted complete' }

// Recipient content is constructed from an explicit allowlist, never a project spread.
export function statusProjection(project, selection) {
  const tasks = project.stages.flatMap(stage => stage.milestones.flatMap(milestone => milestone.tasks))
  if (!selection || typeof selection.goal !== 'boolean' || typeof selection.milestones !== 'boolean' || !Array.isArray(selection.task_ids) || selection.task_ids.some(id => !tasks.some(task => task.id === id)) || typeof selection.document_id !== 'string' || typeof selection.next_steps !== 'string') throw new Error('Choose valid status fields and existing sample tasks.')
  const document = selection.document_id ? project.documents.find(item => item.id === selection.document_id) : null
  if (selection.document_id && !document) throw new Error('The selected approved document is unavailable. Review your selection.')
  const projection = { project_name: project.name }
  if (selection.goal) projection.goal = project.outcome || 'Goal not recorded.'
  if (selection.milestones) projection.milestones = project.stages.flatMap(stage => stage.milestones.map(milestone => ({ title: milestone.name, accepted_tasks: milestone.tasks.filter(task => task.work_status === 'accepted_done').length, total_tasks: milestone.tasks.length })))
  if (selection.task_ids.length) projection.tasks = tasks.filter(task => selection.task_ids.includes(task.id)).map(task => ({ title: task.title, work_status: SHARE_WORK_LABELS[task.work_status] || 'Not started' }))
  if (document) { const revision = currentRevision(document); projection.approved_update = { title: document.title, revision: revision.number, content: revision.content, freshness: documentFreshness(project, document) } }
  if (selection.next_steps.trim()) projection.next_steps = selection.next_steps.trim()
  return projection
}

export function recipientSnapshot(project, id) {
  const publication = project.sharing.publications.find(item => item.id === id)
  if (!publication) return { status: 404, error: 'This local sample link is unavailable. It may belong to another session or a reset workspace.' }
  if (publication.revoked) return { status: 410, error: 'This sample status link has been revoked.' }
  return { status: 200, data: structuredClone({ version: publication.version, published_at: publication.published_at, content: publication.content }) }
}

export function changeSharing(project, parts, method, body, record) {
  if (parts[0] !== 'sharing') return null
  const [, action, id] = parts
  const result = (status, error, data) => ({ status, error, data })
  if (method === 'GET' && action === 'recipient' && parts.length === 3) return recipientSnapshot(project, id)
  if (method !== 'POST' || parts.length !== 2) return result(405, 'Unsupported sample sharing operation.')
  const active = project.sharing.publications.find(item => !item.revoked)
  if (action === 'preview') {
    let content
    try { content = statusProjection(project, body.selection) } catch (error) { return result(400, error.message) }
    project.sharing.draft = { id: `sample-${crypto.randomUUID()}`, selection: structuredClone(body.selection), content, base_publication_id: active?.id || null, base_version: active?.version || 0 }
    return result(200)
  }
  if (action === 'publish') {
    const draft = project.sharing.draft
    if (!draft || body.draft_id !== draft.id) return result(409, 'Preview your selection before publishing.')
    let current
    try { current = statusProjection(project, draft.selection) } catch { return result(409, 'Selected records changed. Prepare a new preview before publishing.') }
    if (JSON.stringify(current) !== JSON.stringify(draft.content) || (active?.id || null) !== draft.base_publication_id || (active?.version || 0) !== draft.base_version) return result(409, 'The preview is outdated. Prepare and review a new preview before publishing.')
    if (current.approved_update?.freshness.startsWith('Review needed') && body.acknowledge_stale !== true) return result(409, 'The selected document needs review. Update it or explicitly acknowledge its freshness warning before publishing.')
    const publication = active || { id: `sample-${crypto.randomUUID()}`, version: 0, revoked: false }
    publication.version += 1
    publication.published_at = new Date(Date.parse('2026-11-02T11:00:00Z') + project.activity.length * 1000).toISOString()
    publication.content = structuredClone(draft.content)
    if (!active) project.sharing.publications.push(publication)
    project.sharing.draft = null
    record(`Local status snapshot ${active ? 'republished' : 'published'}: version ${publication.version}`)
    return result(200)
  }
  if (action === 'revoke') {
    const publication = project.sharing.publications.find(item => item.id === body.publication_id)
    if (!publication) return result(404, 'Sample status link not found.')
    if (!publication.revoked) { publication.revoked = true; record('Local status snapshot revoked.') }
    return result(200)
  }
  return result(405, 'Unsupported sample sharing operation.')
}
