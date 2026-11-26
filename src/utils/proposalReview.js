const text = value => typeof value === 'string' ? value.trim() : ''
const items = value => Array.isArray(value) ? value : []

export function reviewableChanges(proposal) {
  const changes = []
  function add(field, label, normalize) {
    items(proposal[field]).forEach((item, index) => {
      const change = normalize(item)
      if (change) changes.push({ id: `${field}:${index}`, field, label, ...change })
    })
  }
  add('new_tasks', 'New task', item => {
    const task_name = text(item?.task_name)
    const stage_name = text(item?.stage_name) || 'Follow-up'
    const milestone_name = text(item?.milestone_name) || 'Planned Work'
    return task_name ? { title: task_name, detail: `${stage_name} → ${milestone_name}`, payload: { task_name, stage_name, milestone_name } } : null
  })
  add('confirmed_decisions', 'Decision', item => {
    const title = text(item?.title)
    const decision = text(item?.decision)
    const reasoning = text(item?.reasoning)
    return title && decision ? { title, detail: [decision, reasoning].filter(Boolean).join(' — '), payload: { title, decision, reasoning } } : null
  })
  add('candidate_decisions', 'Candidate decision', item => {
    const title = text(item?.title)
    const candidate_proposal = text(item?.candidate_proposal)
    const notes = text(item?.notes)
    return title && candidate_proposal ? { title, detail: [candidate_proposal, notes].filter(Boolean).join(' — '), payload: { title, candidate_proposal, notes } } : null
  })
  add('blockers', 'Blocker', item => {
    const description = text(item?.description)
    const resolution_needed = text(item?.resolution_needed)
    return description ? { title: description, detail: resolution_needed, payload: { description, resolution_needed } } : null
  })
  add('notes', 'Activity note', item => {
    const note = text(item)
    return note ? { title: note, payload: { text: note } } : null
  })
  return changes
}

export function selectedProposal(proposal, selectedIds) {
  const changes = reviewableChanges(proposal).filter(change => selectedIds.includes(change.id))
  if (!changes.length) return null
  const payload = { summary: `Approved ${changes.length} change(s) from Lilly review` }
  for (const change of changes) {
    const group = payload[change.field] ||= []
    group.push({ ...change.payload, selected: true })
  }
  return payload
}
