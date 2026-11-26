export const completionTasks = project => project.stages.flatMap(stage => stage.milestones.flatMap(milestone => milestone.tasks))
export function completionFixture(project) {
  return {
    bugs: [{ id: 'sample-bug-rows', title: 'Invalid row has no row number', steps: 'Preview a CSV with an invalid fourth row.', expected: 'Identify row 4 and explain the error.', actual: 'Error omits the row number.', severity: 'high', status: 'open', task_id: 'sample-task-import' }],
    feedback: [],
    completeness: ['Scope and non-goals reviewed', 'Acceptance criteria reviewed', 'Verification coverage reviewed', 'Privacy and recovery reviewed'].map((title, index) => ({ id: `sample-check-${index}`, title, status: 'pending', reason: '' })),
    preferences: { muted: false, digest: true, capture: false, capture_mode: 'disconnected' },
    queued_activity: [],
    decision_versions: Object.fromEntries(project.decisions.map(item => [item.id, [{ ...item, revision: 1 }]])),
    recovery_checkpoint: false,
    story_fixed: false,
  }
}

export function changeCompletion(project, parts, method, body, record) {
  const [collection, id, action] = parts
  if (!['story', 'bugs', 'feedback', 'completeness', 'preferences', 'capture', 'assistant', 'subtasks'].includes(collection)) return null
  const result = (status, error) => ({ status, error })
  const fail = message => result(400, message)
  const text = value => typeof value === 'string' && Boolean(value.trim())
  const tasks = completionTasks(project)
  if (collection === 'story' && id === 'fix' && method === 'POST') {
    if (!tasks.some(task => task.id === 'sample-task-import')) return fail('The CSV walkthrough task is unavailable in this project.')
    if (!project.story_fixed) {
      project.repository.head = 'sample-c83fa02'
      const fields = { task_id: 'sample-task-import', session_id: 'sample-session-fix', commit: project.repository.head }
      record('Fix missing row numbers in CSV validation.', { ...fields, source: 'git', kind: 'commit', files: ['src/import/preview.js'] })
      record('CSV validation: 9 checks passed, including invalid row numbers. Other coverage remains unverified.', { ...fields, source: 'test', kind: 'test_result', result: 'passed' })
      project.sessions.push({ id: 'sample-session-fix', task_id: fields.task_id, source: 'agent', objective: 'Fix invalid-row reporting', reported_work: 'Row-number fix reported with a new sample test result.', discoveries: 'Previous passing evidence belonged to an older commit.', blockers: 'Column mapping still needs owner review.', remaining_work: 'Review date formats, inspect coverage and decide whether to accept completion.', date: '2026-11-02', revision: 0 })
      const bug = project.bugs.find(item => item.id === 'sample-bug-rows')
      if (bug) bug.status = 'fix_reported'
      project.story_fixed = true
    }
    return result(200)
  }
  if (collection === 'subtasks' && method === 'POST') {
    const task = tasks.find(item => item.id === body.task_id)
    if (!task) return fail('Choose an existing parent task.')
    if (id) {
      const subtask = (task.subtasks || []).find(item => item.id === id)
      if (!subtask || typeof body.completed !== 'boolean') return fail('Choose a subtask and its completion state.')
      subtask.completed = body.completed
    } else {
      if (!text(body.title)) return fail('Give the subtask a title.')
      task.subtasks ||= []
      task.subtasks.push({ id: `sample-${crypto.randomUUID()}`, title: body.title.trim(), completed: false })
    }
    task.revision = (task.revision || 0) + 1
    record(`Subtasks updated: ${task.title}`, { task_id: task.id })
    return result(200)
  }
  if (collection === 'bugs' && ['POST', 'PATCH'].includes(method)) {
    if (!['title', 'steps', 'expected', 'actual'].every(key => text(body[key])) || !['low', 'normal', 'high'].includes(body.severity) || !['open', 'fix_reported', 'closed'].includes(body.status) || !tasks.some(task => task.id === body.task_id)) return fail('Complete the bug details and select a current task, severity and status.')
    const existing = project.bugs.find(item => item.id === id)
    if (id && !existing) return result(404, 'Bug not found.')
    const fields = Object.fromEntries(['title', 'steps', 'expected', 'actual', 'severity', 'status', 'task_id'].map(key => [key, body[key]]))
    if (existing) Object.assign(existing, fields)
    else project.bugs.push({ ...fields, id: `sample-${crypto.randomUUID()}` })
    record(`Bug ${existing ? 'updated' : 'recorded'}: ${body.title}`, { task_id: body.task_id })
    return result(200)
  }
  if (collection === 'feedback') {
    if (method === 'POST' && !id) {
      if (!text(body.title) || typeof body.description !== 'string') return fail('Give the feedback a title and text description.')
      project.feedback.push({ id: `sample-${crypto.randomUUID()}`, title: body.title.trim(), description: body.description.trim(), status: 'pending', source: 'developer' })
      return result(200)
    }
    const item = project.feedback.find(entry => entry.id === id)
    if (!item) return result(404, 'Feedback not found.')
    if (method === 'PATCH' && !action && item.status === 'pending') {
      if (!text(body.title) || typeof body.description !== 'string') return fail('Give the proposal a title and description.')
      Object.assign(item, { title: body.title.trim(), description: body.description.trim() }); return result(200)
    }
    if (method === 'POST' && ['approve', 'reject'].includes(action)) {
      if (item.status !== 'pending') return result(200)
      if (action === 'approve') {
        const milestone = project.stages[0]?.milestones[0]
        if (!milestone) return fail('Add a milestone before approving feedback.')
        const task = { id: `sample-${crypto.randomUUID()}`, title: item.title, description: item.description, work_status: 'planned', completed: false, verification_status: 'not_run', acceptance_criteria: [], dependencies: [], priority: 'normal', due_date: '', revision: 0, feedback_id: item.id }
        milestone.tasks.push(task); project.stages[0].tasks = project.stages[0].milestones.flatMap(m => m.tasks); project.stages[0].complete = false; item.task_id = task.id
      }
      item.status = action === 'approve' ? 'approved' : 'rejected'
      record(`Feedback ${item.status}: ${item.title}`, { task_id: item.task_id }); return result(200)
    }
  }
  if (collection === 'completeness' && method === 'PATCH') {
    const item = project.completeness.find(entry => entry.id === id)
    if (!item || !['pending', 'reviewed', 'not_applicable'].includes(body.status) || typeof body.reason !== 'string' || (body.status === 'not_applicable' && !body.reason.trim())) return fail('Choose a checklist state; Not applicable requires a reason.')
    Object.assign(item, { status: body.status, reason: body.reason.trim() }); return result(200)
  }
  if (collection === 'preferences' && method === 'PATCH') {
    if (['muted', 'digest', 'capture'].some(key => key in body && typeof body[key] !== 'boolean')) return fail('Preferences must be true or false.')
    for (const key of ['muted', 'digest', 'capture']) if (key in body) project.preferences[key] = body[key]
    return result(200)
  }
  if (collection === 'capture' && method === 'POST') {
    if (id === 'mode') {
      if (!['connected', 'offline', 'permission_lost', 'paused', 'disconnected'].includes(body.mode)) return fail('Choose a supported capture state.')
      project.preferences.capture_mode = body.mode; return result(200)
    }
    if (id === 'queue') {
      if (!text(body.summary)) return fail('Describe the simulated activity.')
      project.queued_activity.push({ id: `sample-${crypto.randomUUID()}`, summary: body.summary.trim() }); return result(200)
    }
    if (id === 'retry') {
      if (!project.preferences.capture || project.preferences.capture_mode !== 'connected') return result(409, 'Enable sample capture and choose Connected before retrying the local queue.')
      for (const item of project.queued_activity) record(item.summary, { kind: 'captured_sample' })
      project.queued_activity = []; return result(200)
    }
    if (id === 'interrupt') {
      const session = project.sessions.find(item => item.id === body.session_id)
      if (!session) return fail('Choose an existing session.')
      session.status = 'interrupted'; return result(200)
    }
    if (id === 'resume') {
      const session = project.sessions.find(item => item.id === body.session_id)
      if (!session || session.status !== 'interrupted') return fail('Choose an interrupted session.')
      session.status = 'active'; record(`Session resumed: ${session.objective}`, { task_id: session.task_id, session_id: session.id }); return result(200)
    }
  }
  if (collection === 'assistant' && id === 'draft' && method === 'POST') {
    if (!project.feedback.some(item => item.source === 'sample_lilly' && item.status === 'pending')) project.feedback.push({ id: `sample-${crypto.randomUUID()}`, title: 'Review the recorded project question', description: `Deterministic Lilly sample draft. Recorded question: ${project.open_questions[0] || 'No question recorded; clarify the next outcome with the owner.'} Review scope and acceptance criteria before implementation.`, source: 'sample_lilly', status: 'pending' })
    return result(200)
  }
  if (collection === 'assistant' && id === 'explain' && method === 'POST') {
    if (!text(body.text)) return fail('Enter a message.')
    project.chat_messages.push({ role: 'user', text: body.text.trim(), timestamp: 'Sample clock' }, { role: 'assistant', text: `Labelled Lilly sample response (no live model): ${tasks.length} task(s), ${project.bugs.filter(item => item.status !== 'closed').length} unresolved bug(s). Sources: saved tasks, bugs and project brief. Read the Development Monitor for evidence and pending reviews. Your message did not change the plan. Requirements and priorities remain your decision; use manual forms or the unapproved sample draft in workspace health.`, timestamp: 'Sample clock' })
    return result(200)
  }
  return result(405, 'Unsupported prototype operation.')
}
