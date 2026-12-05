import { taskEvidence } from './continuity.js'

const tasks = project => (project.stages || []).flatMap(stage => (stage.milestones || []).flatMap(milestone => milestone.tasks || []))
export const currentRevision = document => document.revisions.at(-1)

export function documentSources(project, document) {
  const task = tasks(project).find(item => item.id === document.task_id)
  if (document.kind === 'brief') return JSON.stringify({ description: project.description, problem: project.problem, outcome: project.outcome, target_user: project.target_user, inScope: project.inScope, outOfScope: project.outOfScope, rules: project.rules, open_questions: project.open_questions })
  const decisions = project.decisions.filter(item => document.decision_ids.includes(item.id))
  if (document.kind === 'architecture') return JSON.stringify({ decisions, rules: project.rules })
  return JSON.stringify({ task, sessions: project.sessions.filter(item => item.task_id === document.task_id), events: project.activity.filter(item => item.task_id === document.task_id && ['commit', 'test_result', 'completion_claim'].includes(item.kind)), head: project.repository.head })
}

export function documentFreshness(project, document, revision = currentRevision(document)) {
  return revision.source_snapshot === documentSources(project, document) ? 'Matches linked records' : 'Review needed: linked records changed'
}

export function documentDraft(project, document) {
  const bullet = items => items.length ? items.map(item => `- ${item}`).join('\n') : '- None recorded.'
  if (document.kind === 'brief') return `# Product brief\n\nSummary: ${project.description || 'Not recorded.'}\n\nProblem: ${project.problem}\nFor: ${project.target_user}\nOutcome: ${project.outcome}\n\n## In scope\n${bullet(project.inScope)}\n\n## Out of scope\n${bullet(project.outOfScope)}\n\n## Constraints\n${bullet(project.rules)}\n\n## Open questions\n${bullet(project.open_questions)}`
  if (document.kind === 'architecture') return `# Architecture notes\n\n${project.decisions.filter(item => document.decision_ids.includes(item.id)).map(item => `## ${item.title}\nStatus: ${item.status}\nDecision: ${item.decision}\nRationale: ${item.reasoning || 'Not recorded.'}`).join('\n\n') || 'Linked decision removed; review the architecture record.'}\n\n## Constraints\n${bullet(project.rules)}\n\nImplementation details not established by these records remain unspecified.`
  const task = tasks(project).find(item => item.id === document.task_id)
  const evidence = taskEvidence(project, document.task_id)
  return `# Development status\n\nTask: ${task?.title || 'Linked task removed'}\nRecorded work status: ${task?.work_status || 'Unavailable'}\nCurrent sample commit: ${project.repository.head}\n\n## Verification\n${evidence.label}\n${bullet(evidence.conflicts)}\n\n## Sessions and remaining work\n${project.sessions.filter(item => item.task_id === document.task_id).map(item => `- ${item.objective}: ${item.remaining_work || 'Remaining work not recorded.'}`).join('\n') || 'No sessions recorded.'}\n\nRepository, agent and test records are simulated. Completion is not verified by this document.`
}

export function createDocumentFixture(project) {
  const allTasks = tasks(project)
  const focusTask = allTasks.find(t => t.work_status !== 'accepted_done') || allTasks[0]
  const firstDecision = (project.decisions || [])[0]
  return [
    { id: 'sample-doc-brief', title: 'Product brief', kind: 'brief', decision_ids: [] },
    { id: 'sample-doc-architecture', title: 'Architecture notes', kind: 'architecture', decision_ids: firstDecision ? [firstDecision.id] : [] },
    { id: 'sample-doc-status', title: 'Development status', kind: 'status', task_id: focusTask?.id || '', decision_ids: [] },
  ].map(document => ({
    ...document,
    revisions: [{
      number: 1,
      content: document.kind === 'status'
        ? `# Development status\n\nTask: ${focusTask?.title || 'No active task yet'}\nInitial snapshot recorded before the latest review cycle.`
        : documentDraft(project, document),
      source_snapshot: document.kind === 'status' ? 'before-development-session' : documentSources(project, document),
      date: '2026-11-02',
      reason: 'Initial sample document',
      author: 'Sample fixture',
    }],
  }))
}

// All writes stay inside the existing sample adapter. Return null for other routes.
export function changeDocument(project, parts, method, body, record) {
  const [collection, id, action] = parts
  if (!['documents', 'document-proposals'].includes(collection)) return null
  const result = (status, error) => ({ status, error })
  const document = collection === 'documents' ? project.documents.find(item => item.id === id) : null
  if (collection === 'documents') {
    if (!document) return result(404, 'Sample document not found.')
    const current = currentRevision(document)
    if (method === 'POST' && action === 'propose' && parts.length === 3) {
      const source_snapshot = documentSources(project, document)
      const existing = project.document_proposals.find(item => item.document_id === id && item.status === 'pending' && item.base_revision === current.number && item.source_snapshot === source_snapshot)
      if (!existing) {
        project.document_proposals.push({ id: `sample-${crypto.randomUUID()}`, document_id: id, status: 'pending', base_revision: current.number, base_content: current.content, source_snapshot, content: documentDraft(project, document), reason: `Review ${document.title.toLowerCase()} against its currently linked records. This is a deterministic sample draft, not AI analysis.`, source_ids: document.kind === 'brief' ? [project.id] : document.kind === 'architecture' ? document.decision_ids : [document.task_id, ...project.sessions.filter(item => item.task_id === document.task_id).map(item => item.id), ...taskEvidence(project, document.task_id).events.filter(item => item.commit).map(item => item.id)] })
        record(`Documentation update proposed: ${document.title}`, { document_id: id })
      }
      return result(200)
    }
    if (method === 'POST' && action === 'restore' && parts.length === 3) {
      if (body.expected_revision !== current.number) return result(409, 'The document changed. Review the latest revision before restoring.')
      const old = document.revisions.find(item => item.number === body.revision)
      if (!old || old.number === current.number) return result(400, 'Choose an earlier document revision.')
      document.revisions.push({ ...structuredClone(old), number: current.number + 1, date: '2026-11-02', author: 'Developer', reason: `Restored revision ${old.number}`, restored_from: old.number })
      record(`Document restored as revision ${current.number + 1}: ${document.title}`, { document_id: id })
      return result(200)
    }
    return result(405, 'Unsupported document operation.')
  }
  const proposal = project.document_proposals.find(item => item.id === id)
  if (!proposal) return result(404, 'Sample proposal not found.')
  const linked = project.documents.find(item => item.id === proposal.document_id)
  if (method === 'POST' && action === 'approve' && proposal.status === 'approved') return result(200)
  if (method === 'POST' && action === 'reject' && proposal.status === 'rejected') return result(200)
  if (proposal.status !== 'pending') return result(409, 'This proposal has already been reviewed.')
  if (method === 'PATCH' && !action && parts.length === 2) {
    if (typeof body.content !== 'string' || !body.content.trim()) return result(400, 'Enter proposed document content.')
    proposal.content = body.content
    return result(200)
  }
  if (method === 'POST' && ['approve', 'reject'].includes(action) && parts.length === 3) {
    if (action === 'approve') {
      const current = currentRevision(linked)
      if (proposal.base_revision !== current.number || proposal.source_snapshot !== documentSources(project, linked)) return result(409, 'This proposal is outdated. Create and review a fresh proposal against the latest document and linked records.')
      linked.revisions.push({ number: current.number + 1, content: proposal.content, source_snapshot: proposal.source_snapshot, date: '2026-11-02', author: 'Developer', reason: proposal.reason, proposal_id: id })
      proposal.approved_revision = current.number + 1
    }
    proposal.status = action === 'approve' ? 'approved' : 'rejected'
    record(`Documentation proposal ${proposal.status}: ${linked.title}`, { document_id: linked.id })
    return result(200)
  }
  return result(405, 'Unsupported proposal operation.')
}
