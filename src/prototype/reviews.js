export function pendingReviews(project) {
  return [
    ...(project.update_proposals || []).filter(item => item.status === 'pending').map(item => ({ id: item.id, kind: 'proposal', title: item.summary || 'Update proposal', record: item })),
    ...(project.actions || []).filter(item => item.status === 'pending').map(item => ({ id: item.id, kind: 'action', title: item.title, record: item })),
    ...(project.feedback || []).filter(item => item.status === 'pending').map(item => ({ id: item.id, kind: 'feedback', title: item.title, record: item })),
    ...(project.document_proposals || []).filter(item => item.status === 'pending').map(item => ({ id: item.id, kind: 'document', title: project.documents.find(document => document.id === item.document_id)?.title || 'Document proposal', record: item })),
    ...(project.decisions || []).filter(item => item.status === 'candidate').map(item => ({ id: item.id, kind: 'decision', title: item.title, record: item })),
    ...(project.reminders || []).filter(item => (item.needs_review || item.status === 'failed') && item.status !== 'cancelled').map(item => ({ id: item.id, kind: 'reminder', title: item.title, record: item })),
  ]
}
