import { processLillyMessage } from './assistant.js'

export const completionTasks = project => (project.stages || []).flatMap(stage => (stage.milestones || []).flatMap(milestone => milestone.tasks || []))

export function completionFixture(project) {
  return {
    bugs: project.bugs || [],
    feedback: project.feedback || [],
    completeness: project.completeness || ['Scope and non-goals reviewed', 'Acceptance criteria reviewed', 'Verification coverage reviewed', 'Privacy and recovery reviewed'].map((title, index) => ({ id: `sample-check-${index}`, title, status: 'pending', reason: '' })),
    preferences: project.preferences || { muted: false, digest: true, capture: false, capture_mode: 'disconnected' },
    queued_activity: project.queued_activity || [],
    decision_versions: project.decision_versions || Object.fromEntries((project.decisions || []).map(item => [item.id, [{ ...item, revision: 1 }]])),
    recovery_checkpoint: false,
    story_fixed: false,
  }
}

function buildUpdateProposalFromText(rawText, project) {
  const text = rawText.trim()
  const lower = text.toLowerCase()
  const tasks = completionTasks(project)
  const items = []

  // Match existing task by significant word overlap
  const matchedTask = tasks.find(task => {
    const words = task.title.toLowerCase().split(/\W+/).filter(w => w.length >= 4)
    return words.some(word => lower.includes(word))
  })

  if (/\b(decid\w*|decision|standardiz\w*|chose|choose|limit|enforce|always|never)\b/i.test(text)) {
    const clean = text.replace(/^(decided to|decision:|we decided to)\s*/i, '').trim()
    items.push({
      id: `item-${crypto.randomUUID()}`,
      kind: 'decision',
      title: clean.length > 64 ? `${clean.slice(0, 61)}…` : clean,
      decision: clean,
      reasoning: 'Captured from update message; review rationale before enforcing.',
      status: 'active',
    })
  }

  if (/\b(block\w*|stuck|waiting on|waiting for|impediment|fail\w*|broken|cannot|can't)\b/i.test(text)) {
    items.push({
      id: `item-${crypto.randomUUID()}`,
      kind: 'blocker',
      description: text,
      resolution_needed: 'Confirm root cause and owner action needed to unblock.',
    })
  }

  if (/\?|\b(question|unsure|clarify|which|whether)\b/i.test(text)) {
    items.push({
      id: `item-${crypto.randomUUID()}`,
      kind: 'open_question',
      question: text.endsWith('?') ? text : `${text}?`,
    })
  }

  if (matchedTask && /\b(done|finish\w*|complet\w*|built|implement\w*|progress|work\w* on|fix\w*)\b/i.test(text)) {
    const claimDone = /\b(done|finish\w*|complet\w*)\b/i.test(text)
    items.push({
      id: `item-${crypto.randomUUID()}`,
      kind: 'task_status',
      task_id: matchedTask.id,
      task_title: matchedTask.title,
      work_status: claimDone ? 'reported_done' : 'in_progress',
      note: 'Work status update only; test verification remains tracked separately.',
    })
  } else if (!items.length || /\b(add task|new task|need to|should|todo|next)\b/i.test(text)) {
    items.push({
      id: `item-${crypto.randomUUID()}`,
      kind: 'new_task',
      title: text.length > 80 ? `${text.slice(0, 77)}…` : text,
      description: text,
    })
  }

  return {
    id: `sample-${crypto.randomUUID()}`,
    status: 'pending',
    source: 'sample_lilly',
    source_text: text,
    summary: `Drafted ${items.length} reviewable change(s) from your update`,
    created_at: '2026-11-02T10:15:00Z',
    items,
  }
}

export function changeCompletion(project, parts, method, body, record) {
  const [collection, id, action] = parts
  if (!['story', 'bugs', 'feedback', 'completeness', 'preferences', 'capture', 'assistant', 'subtasks', 'sources', 'proposals', 'tour'].includes(collection)) return null
  const result = (status, error) => ({ status, error })
  const fail = message => result(400, message)
  const text = value => typeof value === 'string' && Boolean(value.trim())
  const tasks = completionTasks(project)

  if (collection === 'tour' && method === 'POST') {
    if ('dismissed' in body) project.tour_dismissed = Boolean(body.dismissed)
    if (typeof body.skip_step === 'string') {
      project.tour_skipped ||= []
      if (!project.tour_skipped.includes(body.skip_step)) project.tour_skipped.push(body.skip_step)
    }
    if (typeof body.unskip_step === 'string') {
      project.tour_skipped = (project.tour_skipped || []).filter(id => id !== body.unskip_step)
    }
    if (typeof body.complete_signal === 'string' && body.complete_signal.trim()) {
      project.tour_signals ||= []
      if (!project.tour_signals.includes(body.complete_signal.trim())) {
        project.tour_signals.push(body.complete_signal.trim())
      }
    }
    if (body.reset) {
      project.tour_dismissed = false
      project.tour_skipped = []
      project.tour_signals = []
    }
    return result(200)
  }

  if (collection === 'sources' && method === 'POST') {
    project.integrations ||= {
      github: { authorized: false, account: 'demo-builder', repository: '', available_repositories: ['demo-builder/pilot-app'], permissions: ['Read repository metadata', 'Read commits & branches', 'Read pull requests & checks'], last_synced: null },
      codex: { connected: false, pairing_code: 'MYLOG-SAMPLE-4821', paired_checkout: '', token_issued: false, last_report_at: null },
    }
    if (id === 'github' && action === 'authorize') {
      const repo = text(body.repository) ? body.repository.trim() : (project.integrations.github.available_repositories?.[0] || 'demo-builder/pilot-app')
      project.integrations.github.authorized = true
      project.integrations.github.repository = repo
      project.integrations.github.last_synced = '2026-11-02T10:00:00Z'
      if (!project.integrations.github.available_repositories.includes(repo)) {
        project.integrations.github.available_repositories.push(repo)
      }
      project.repository = {
        id: 'sample-repo-github',
        name: repo,
        branch: project.repository?.branch || 'main',
        head: project.repository?.head || 'sample-a61d8b0',
      }
      record(`Read-only GitHub access authorized for ${repo}.`, { source: 'git', kind: 'connection' })
      return result(200)
    }
    if (id === 'github' && action === 'disconnect') {
      project.integrations.github.authorized = false
      project.integrations.github.repository = ''
      project.repository = { id: 'unconnected', name: 'Not connected', branch: '', head: project.repository?.head || '' }
      record('GitHub read-only access disconnected in this sample.', { source: 'developer', kind: 'connection' })
      return result(200)
    }
    if (id === 'codex' && action === 'connect') {
      project.integrations.codex.connected = true
      project.integrations.codex.token_issued = true
      project.integrations.codex.paired_checkout = project.integrations.github.repository || project.name
      project.integrations.codex.last_report_at = '2026-11-02T10:05:00Z'
      record('Simulated Codex MCP connection enabled for read-only context & session reports.', { source: 'agent', kind: 'connection' })
      return result(200)
    }
    if (id === 'codex' && action === 'disconnect') {
      project.integrations.codex.connected = false
      project.integrations.codex.token_issued = false
      project.integrations.codex.paired_checkout = ''
      record('Simulated Codex connection revoked.', { source: 'developer', kind: 'connection' })
      return result(200)
    }
    return fail('Choose a supported source action.')
  }

  if (collection === 'story' && id === 'fix' && method === 'POST') {
    const targetTask = tasks.find(t => t.verification_status === 'failed' || t.work_status === 'reported_done' || t.work_status === 'blocked') || tasks[0]
    if (!targetTask) return fail('Add at least one task before loading a simulated fix.')
    if (!project.story_fixed) {
      const nextCommit = `fix-${crypto.randomUUID().slice(0, 7)}`
      project.repository ||= { id: 'sim-repo', name: project.name, branch: 'main', head: nextCommit }
      project.repository.head = nextCommit
      const fields = { task_id: targetTask.id, session_id: `session-fix-${crypto.randomUUID().slice(0, 6)}`, commit: nextCommit }
      record(`Commit fix for "${targetTask.title}".`, { ...fields, source: 'git', kind: 'commit', files: ['src/fix-patch.js'] })
      record(`Checks passed on ${nextCommit} for "${targetTask.title}". Earlier failing checks are preserved as stale history; owner acceptance remains separate.`, { ...fields, source: 'test', kind: 'test_result', result: 'passed' })
      targetTask.verification_status = 'passed'
      project.sessions.push({
        id: fields.session_id,
        task_id: fields.task_id,
        source: 'agent',
        agent: 'Codex (simulated)',
        objective: `Fix failing check on "${targetTask.title}"`,
        reported_work: `Applied fix on ${nextCommit} with passing sample check.`,
        discoveries: 'Previous failing evidence belonged to an earlier commit and remains preserved.',
        blockers: 'Owner review needed to resolve blocker and accept completion.',
        remaining_work: 'Owner acceptance remains separate—review evidence and mark Accepted complete when ready.',
        date: '2026-11-02',
        status: 'active',
        revision: 0,
      })
      const openBug = (project.bugs || []).find(item => item.task_id === targetTask.id && item.status === 'open')
      if (openBug) openBug.status = 'fix_reported'
      project.story_fixed = true
    }
    return result(200)
  }

  if (collection === 'story' && id === 'simulate' && method === 'POST') {
    const task = tasks.find(item => item.id === body.task_id)
    if (!task) return fail('Choose an existing roadmap task to simulate development activity.')
    if (!text(body.commit_summary)) return fail('Describe the simulated commit change.')
    const commit = `sample-${crypto.randomUUID().slice(0, 7)}`
    const sessionId = `sample-session-${crypto.randomUUID().slice(0, 6)}`
    const files = typeof body.files_changed === 'string'
      ? body.files_changed.split(',').map(f => f.trim()).filter(Boolean)
      : []
    project.repository ||= { id: 'sample-repo-github', name: project.integrations?.github?.repository || 'demo-builder/sample', branch: 'main', head: commit }
    project.repository.head = commit
    record(body.commit_summary.trim(), { task_id: task.id, session_id: sessionId, commit, source: 'git', kind: 'commit', files })

    const agentObjective = text(body.agent_summary) ? body.agent_summary.trim() : `Work on ${task.title}`
    const testStatus = ['passed', 'failed', 'none'].includes(body.test_status) ? body.test_status : 'none'
    const claimComplete = body.claim_complete === true || body.claim_complete === 'true'
    const testSummary = text(body.test_summary)
      ? body.test_summary.trim()
      : testStatus === 'failed'
        ? `Check failed on ${commit}: validation assertion failed for ${task.title}.`
        : `Checks passed on ${commit} for ${task.title}.`

    project.sessions.push({
      id: sessionId,
      task_id: task.id,
      source: 'agent',
      agent: 'Codex (simulated)',
      objective: agentObjective,
      reported_work: claimComplete ? `Codex reported "${task.title}" complete.` : `Codex logged progress on "${task.title}".`,
      discoveries: files.length ? `Touched ${files.join(', ')}.` : 'Simulated workspace session.',
      blockers: testStatus === 'failed' ? testSummary : 'None reported by agent.',
      remaining_work: testStatus === 'failed'
        ? 'Investigate the failing check before accepting completion.'
        : claimComplete
          ? 'Owner review needed to verify coverage and accept completion.'
          : 'Continue implementation and run verification checks.',
      date: '2026-11-02',
      status: 'active',
      started_at: new Date().toISOString(),
      revision: 0,
    })

    if (claimComplete) {
      record(`Codex reports "${task.title}" complete.`, { task_id: task.id, session_id: sessionId, commit, source: 'agent', kind: 'completion_claim' })
    }
    if (testStatus === 'passed' || testStatus === 'failed') {
      record(testSummary, { task_id: task.id, session_id: sessionId, commit, source: 'test', kind: 'test_result', result: testStatus })
    }

    if (body.propose_update === true || body.propose_update === 'true') {
      project.update_proposals ||= []
      project.update_proposals.push({
        id: `sample-${crypto.randomUUID()}`,
        status: 'pending',
        source: 'codex_simulated',
        source_text: `${agentObjective} (${commit})`,
        summary: `Codex session proposal for "${task.title}"`,
        created_at: '2026-11-02T10:20:00Z',
        items: [
          ...(claimComplete ? [{
            id: `item-${crypto.randomUUID()}`,
            kind: 'task_status',
            task_id: task.id,
            task_title: task.title,
            work_status: testStatus === 'failed' ? 'blocked' : 'reported_done',
            note: testStatus === 'failed'
              ? 'Codex claimed completion, but a test failed at the same commit—review conflict before accepting.'
              : 'Codex reported work complete; owner acceptance still required.',
          }] : []),
          ...(testStatus === 'failed' ? [{
            id: `item-${crypto.randomUUID()}`,
            kind: 'blocker',
            description: `Failing test on ${commit} for "${task.title}": ${testSummary}`,
            resolution_needed: 'Review failure output and fix before marking task accepted complete.',
          }] : []),
        ],
      })
    }
    return result(200)
  }

  if (collection === 'proposals') {
    project.update_proposals ||= []
    const proposal = project.update_proposals.find(item => item.id === id)
    if (!proposal) return result(404, 'Update proposal not found.')
    if (method === 'POST' && action === 'reject') {
      proposal.status = 'rejected'
      record(`Proposal discarded: ${proposal.summary}`, { source: 'developer' })
      return result(200)
    }
    if (method === 'POST' && action === 'approve') {
      if (proposal.status !== 'pending') return result(200)
      const selectedIds = Array.isArray(body.selected_ids) ? body.selected_ids : proposal.items.map(i => i.id)
      const chosen = proposal.items.filter(item => selectedIds.includes(item.id))
      if (!chosen.length) return fail('Select at least one proposed change to apply.')

      let applied = 0
      for (const item of chosen) {
        if (item.kind === 'task_status') {
          const task = tasks.find(t => t.id === item.task_id)
          if (task) {
            task.work_status = item.work_status
            task.completed = task.work_status === 'accepted_done'
            task.revision = (task.revision || 0) + 1
            for (const stage of project.stages || []) {
              stage.tasks = (stage.milestones || []).flatMap(m => m.tasks || [])
              stage.complete = stage.tasks.length > 0 && stage.tasks.every(t => t.work_status === 'accepted_done')
            }
            applied++
          }
        } else if (item.kind === 'task_edit') {
          const task = tasks.find(t => t.id === item.task_id)
          if (task) {
            if ('assignee' in item) task.assignee = item.assignee
            if ('priority' in item) task.priority = item.priority
            if ('archived' in item) task.archived = Boolean(item.archived)
            task.revision = (task.revision || 0) + 1
            applied++
          }
        } else if (item.kind === 'scope_add') {
          if (['inScope', 'outOfScope', 'rules'].includes(item.field) && item.value) {
            project[item.field] ||= []
            if (!project[item.field].includes(item.value)) project[item.field].push(item.value)
            applied++
          }
        } else if (item.kind === 'new_task') {
          let milestone = project.stages[0]?.milestones?.[0]
          if (!milestone) {
            const stageId = `sample-${crypto.randomUUID()}`
            const stage = { id: stageId, name: 'Planned Work', complete: false, milestone: 'Initial Milestone', tasks: [], milestones: [{ id: `${stageId}-m`, name: 'Initial Milestone', tasks: [] }] }
            project.stages.push(stage)
            milestone = stage.milestones[0]
          }
          const newTask = { id: `sample-${crypto.randomUUID()}`, title: item.title, description: item.description || '', acceptance_criteria: [], priority: 'normal', due_date: '', work_status: 'planned', verification_status: 'not_run', dependencies: [], decision_ids: [], assignee: item.assignee || '', tags: [], estimate: '', archived: false, comments: [], attachments: [], revision: 0, completed: false }
          milestone.tasks.push(newTask)
          project.stages[0].tasks = project.stages[0].milestones.flatMap(m => m.tasks)
          project.stages[0].complete = false
          applied++
        } else if (item.kind === 'decision') {
          const decId = `sample-${crypto.randomUUID()}`
          const dec = { id: decId, title: item.title, decision: item.decision, reasoning: item.reasoning || '', status: item.status || 'active', date: '2026-11-02' }
          project.decisions.push(dec)
          project.decision_versions[decId] = [{ ...dec, revision: 1 }]
          applied++
        } else if (item.kind === 'blocker') {
          project.blockers.push({ id: `sample-${crypto.randomUUID()}`, description: item.description, resolution_needed: item.resolution_needed || '', date: '2026-11-02' })
          applied++
        } else if (item.kind === 'open_question') {
          project.open_questions ||= []
          if (!project.open_questions.includes(item.question)) project.open_questions.push(item.question)
          applied++
        }
      }
      proposal.status = 'approved'
      record(`Approved ${applied} proposed update(s) from ${proposal.source === 'codex_simulated' ? 'Codex' : 'Lilly'} review.`, { source: 'developer' })
      return result(200)
    }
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
  if (collection === 'bugs' && method === 'POST' && action === 'promote') {
    const bug = project.bugs.find(item => item.id === id)
    if (!bug) return result(404, 'Bug not found.')
    if (bug.task_id && tasks.some(item => item.id === bug.task_id)) {
      return result(200)
    }
    let stage = project.stages[0]
    let milestone = stage?.milestones?.[0]
    if (!milestone) {
      const stageId = `sample-${crypto.randomUUID()}`
      stage = { id: stageId, name: 'Bug Triage & Fixes', complete: false, milestone: 'Triage Queue', tasks: [], milestones: [{ id: `${stageId}-m`, name: 'Triage Queue', tasks: [] }] }
      project.stages.push(stage)
      milestone = stage.milestones[0]
    }
    const newTask = {
      id: `sample-${crypto.randomUUID()}`,
      title: `Fix bug: ${bug.title}`,
      description: `Reproduce: ${bug.steps}\nExpected: ${bug.expected}\nActual: ${bug.actual}`,
      acceptance_criteria: [bug.expected, `Verify "${bug.title}" no longer reproduces.`].filter(Boolean),
      criteria_checks: [bug.expected, `Verify "${bug.title}" no longer reproduces.`].filter(Boolean).map(() => 'unverified'),
      priority: bug.severity === 'high' ? 'high' : bug.severity === 'low' ? 'low' : 'normal',
      due_date: '',
      work_status: 'planned',
      verification_status: 'not_run',
      dependencies: [],
      decision_ids: [],
      assignee: '',
      tags: ['bug'],
      estimate: 'S',
      archived: false,
      comments: [],
      attachments: [],
      bug_id: bug.id,
      completed: false,
      revision: 0,
    }
    milestone.tasks.push(newTask)
    stage.tasks = stage.milestones.flatMap(m => m.tasks)
    stage.complete = false
    bug.task_id = newTask.id
    record(`Promoted bug "${bug.title}" to roadmap task.`, { task_id: newTask.id })
    return result(200)
  }
  if (collection === 'bugs' && ['POST', 'PATCH'].includes(method)) {
    const linkedTaskOk = !body.task_id || tasks.some(task => task.id === body.task_id)
    if (!['title', 'steps', 'expected', 'actual'].every(key => text(body[key])) || !['low', 'normal', 'high'].includes(body.severity) || !['open', 'fix_reported', 'closed'].includes(body.status) || !linkedTaskOk) return fail('Complete the bug details and select a valid severity and status.')
    const existing = project.bugs.find(item => item.id === id)
    if (id && !existing) return result(404, 'Bug not found.')
    const fields = Object.fromEntries(['title', 'steps', 'expected', 'actual', 'severity', 'status', 'task_id'].map(key => [key, body[key] || '']))
    if (existing) Object.assign(existing, fields)
    else project.bugs.push({ ...fields, id: `sample-${crypto.randomUUID()}` })
    record(`Bug ${existing ? 'updated' : 'recorded'}: ${body.title}`, { task_id: body.task_id || undefined })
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
        const task = { id: `sample-${crypto.randomUUID()}`, title: item.title, description: item.description, work_status: 'planned', completed: false, verification_status: 'not_run', acceptance_criteria: [], dependencies: [], decision_ids: [], priority: 'normal', due_date: '', revision: 0, feedback_id: item.id }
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
      const anchor = session.resumed_at || session.started_at
      if (anchor) {
        const anchorMs = Date.parse(anchor)
        if (!Number.isNaN(anchorMs)) {
          session.accumulated_seconds = (Number(session.accumulated_seconds) || 0) + Math.max(0, Math.floor((Date.now() - anchorMs) / 1000))
        }
      } else if (!session.accumulated_seconds) {
        const times = (project.activity || []).filter(e => e.session_id === session.id && e.date).map(e => Date.parse(e.date)).filter(ms => !Number.isNaN(ms))
        if (times.length >= 2) session.accumulated_seconds = Math.max(0, Math.round((Math.max(...times) - Math.min(...times)) / 1000))
      }
      session.status = 'interrupted'
      session.paused_at = new Date().toISOString()
      return result(200)
    }
    if (id === 'resume') {
      const session = project.sessions.find(item => item.id === body.session_id)
      if (!session || session.status !== 'interrupted') return fail('Choose an interrupted session.')
      session.status = 'active'
      session.resumed_at = new Date().toISOString()
      record(`Session resumed: ${session.objective}`, { task_id: session.task_id, session_id: session.id })
      return result(200)
    }
  }
  if (collection === 'assistant' && id === 'draft' && method === 'POST') {
    if (!project.feedback.some(item => item.source === 'sample_lilly' && item.status === 'pending')) project.feedback.push({ id: `sample-${crypto.randomUUID()}`, title: 'Review the recorded project question', description: `Deterministic Lilly sample draft. Recorded question: ${project.open_questions[0] || 'No question recorded; clarify the next outcome with the owner.'} Review scope and acceptance criteria before implementation.`, source: 'sample_lilly', status: 'pending' })
    return result(200)
  }
  if (collection === 'assistant' && id === 'explain' && method === 'POST') {
    if (!text(body.text)) return fail('Enter a message.')
    const outcome = processLillyMessage(
      body.text,
      project,
      Array.isArray(body.allProjects) ? body.allProjects : [],
      body.uiContext || null,
    )
    if (outcome.proposal) {
      project.update_proposals ||= []
      project.update_proposals.push(outcome.proposal)
    }
    const stamp = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    project.chat_messages ||= []
    project.chat_messages.push(
      { role: 'user', text: body.text.trim(), timestamp: stamp },
      { role: 'assistant', text: outcome.reply, timestamp: stamp },
    )
    return result(200)
  }
  return result(405, 'Unsupported prototype operation.')
}
