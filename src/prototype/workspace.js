// Browser-memory fixture only. This module has no network or storage access.
import { createContinuityFixture } from './continuity.js'
import { createDocumentFixture, changeDocument } from './documents.js'
import { changeSharing } from './sharing.js'
import { completionFixture, changeCompletion } from './completion.js'
import { createsDependencyCycle } from './readiness.js'
export const SAMPLE_PROJECT_ID = 'prototype-expense-tracker'
export const SAMPLE_DATE = '2026-11-02'
export const WORK_STATES = { planned: 'Not started', in_progress: 'In progress', blocked: 'Blocked', reported_done: 'Reported complete', accepted_done: 'Accepted complete' }
export const EFFORT_SIZES = ['', 'XS', 'S', 'M', 'L']
export const projectTasks = project => (project.stages || []).flatMap(stage => stage.milestones.flatMap(m => m.tasks))
export function taskReadiness(task, tasks) {
  const reasons = []
  if (!task.description?.trim()) reasons.push('Describe the outcome before starting.')
  if (!task.acceptance_criteria?.some(item => item.trim())) reasons.push('Add observable acceptance criteria.')
  for (const id of task.dependencies || []) {
    const dependency = tasks.find(item => item.id === id)
    if (!dependency) reasons.push('A linked dependency is missing. Review the link.')
    else if (dependency.work_status !== 'accepted_done') reasons.push(`Waiting for: ${dependency.title}`)
  }
  return reasons
}
export const isOverdue = task => Boolean(task.due_date && task.due_date < SAMPLE_DATE && task.work_status !== 'accepted_done')
export const PERSONAL_SAMPLE = { name: 'Reading Notes', group: 'Personal', description: 'A place to collect reading notes. Grouping preview only; no connected workflow in this slice.' }

export function createSampleProject() {
  const task = { id: 'sample-task-import', title: 'Import expense CSV with useful validation errors', completed: false, sort_order: 0,
    description: 'Preview a CSV before saving expenses, and explain every invalid row so the freelancer can correct it.',
    acceptance_criteria: ['Preview valid rows before saving.', 'Identify each invalid row by number and explain the error.', 'Reject files larger than 2 MB with a clear message.'],
    priority: 'high', due_date: '2026-11-04', work_status: 'planned', verification_status: 'not_run', dependencies: ['sample-task-columns'], decision_ids: ['sample-decision-size'],
    assignee: '', tags: ['csv', 'validation'], estimate: 'M', archived: false,
    comments: [{ id: 'sample-comment-1', author: 'You (Owner)', text: 'Keep preview errors anchored to original CSV 1-based row numbers before adding multi-file support.', created_at: '2026-11-01T15:30:00Z' }],
    attachments: [], revision: 0,
  }
  const dependency = { id: 'sample-task-columns', title: 'Confirm CSV column mapping', completed: false, description: 'Agree which date, amount and description columns the first import accepts.', acceptance_criteria: [], priority: 'normal', due_date: '2026-11-01', work_status: 'planned', verification_status: 'not_run', dependencies: [], assignee: '', tags: ['csv', 'schema'], estimate: 'S', archived: false, comments: [], attachments: [], revision: 0 }
  const project = {
    id: SAMPLE_PROJECT_ID, isPrototype: true, name: 'Pocket Ledger · Sample',
    client: 'Northstar Studio · Sample', phase: 'Prototype',
    members: [{ id: 'member-owner', name: 'You (Owner)', role: 'Builder' }],
    problem: 'Expense entry takes too long when records already exist in CSV files.',
    target_user: 'A solo freelancer reviewing monthly expenses.',
    outcome: 'Import a small CSV confidently without retyping or losing invalid rows.',
    open_questions: ['Which date formats should the first release accept?'],
    description: 'Help a solo freelancer import expenses without retyping them. Release goal: import a small CSV and explain invalid rows before saving.',
    inScope: ['CSV preview and validation', 'Explain malformed rows before saving'],
    outOfScope: ['Bank connections', 'Team accounts'],
    rules: ['Never silently discard an invalid row.', 'Keep imported expenses private.'],
    stages: [{ id: 'sample-stage-import', name: 'CSV import', complete: false, milestone: 'Safe import preview', task: task.title,
      tasks: [task, dependency], milestones: [{ id: 'sample-milestone-preview', name: 'Safe import preview', tasks: [task, dependency] }] }],
    decisions: [{ id: 'sample-decision-size', title: 'Small imports first', decision: 'Limit the first release to CSV files up to 2 MB.', reasoning: 'Keep preview and error handling understandable before expanding capacity.', status: 'active', date: '2026-10-31' }],
    blockers: [{ id: 'sample-blocker-rows', description: 'Malformed rows are not explained in the preview.', resolution_needed: 'Show row numbers and errors before accepting the import.', date: '2026-10-31' }],
    ...createContinuityFixture(),
    notes: [], actions: [], reminders: [], history: [], chat_messages: [],
  }
  project.documents = createDocumentFixture(project)
  project.document_proposals = []
  project.update_proposals = []
  project.integrations = {
    github: {
      authorized: true,
      account: 'demo-builder',
      repository: 'demo-builder/pocket-ledger',
      available_repositories: ['demo-builder/pocket-ledger', 'demo-builder/pocket-ledger-docs'],
      permissions: ['Read repository metadata', 'Read commits & branches', 'Read pull requests & checks'],
      last_synced: '2026-11-02T09:40:00Z',
    },
    codex: {
      connected: true,
      pairing_code: 'MYLOG-SAMPLE-4821',
      paired_checkout: 'pocket-ledger',
      token_issued: true,
      last_report_at: '2026-11-02T09:35:00Z',
    },
  }
  project.sharing = { draft: null, publications: [] }
  Object.assign(project, completionFixture(project))
  return project
}

export function createSampleWorkspace(initialProject = createSampleProject()) {
  const baseline = structuredClone(initialProject)
  baseline.recovery_checkpoint = false
  let project = structuredClone(baseline)
  let checkpoint = null
  const response = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } })
  const missing = () => response({ error: 'Sample item not found.' }, 404)
  function record(summary, fields = {}) {
    project.activity.push({ id: `sample-${crypto.randomUUID()}`, date: new Date(Date.parse(`${SAMPLE_DATE}T10:00:00Z`) + project.activity.length * 1000).toISOString(), source: 'developer', kind: 'record_update', simulated: true, summary, ...fields })
  }
  function normalise() {
    for (const stage of project.stages) stage.tasks = stage.milestones.flatMap(m => m.tasks)
  }
  return {
    snapshot: () => structuredClone(project),
    reset() { project = structuredClone(baseline); checkpoint = null; return this.snapshot() },
    updateScope(changes) {
      for (const key of ['inScope', 'outOfScope', 'rules']) if (Array.isArray(changes[key])) project[key] = structuredClone(changes[key])
      record('Project scope or constraints updated in the sample.')
      return this.snapshot()
    },
    async request(url, options = {}) {
      const path = new URL(url, 'http://sample.local').pathname
      // Fail closed: no sample request is ever forwarded to a real endpoint.
      const prefix = `/api/projects/${project.id}`
      if (path !== prefix && !path.startsWith(`${prefix}/`)) return response({ error: 'This operation is unavailable in the local prototype. No external request was sent.' }, 409)
      const method = options.method || 'GET'
      let body
      try { body = JSON.parse(options.body || '{}') } catch { return response({ error: 'Invalid sample request.' }, 400) }
      if (!body || typeof body !== 'object' || Array.isArray(body)) return response({ error: 'Enter an object for the sample request.' }, 400)
      const parts = path.slice(prefix.length).split('/').filter(Boolean)
      if (!parts.length) {
        if (method === 'GET') return response(project)
        if (method === 'PATCH') {
          for (const key of ['name', 'description', 'client', 'phase', 'problem', 'target_user', 'outcome']) if (typeof body[key] === 'string') project[key] = body[key]
          if (Array.isArray(body.open_questions) && body.open_questions.every(item => typeof item === 'string')) project.open_questions = body.open_questions
          record('Project brief updated in the sample.')
          return response(project)
        }
        return response({ error: 'Use Reset sample instead of deleting the sample workspace.' }, 409)
      }
      const [collection, id, action] = parts
      if (collection === 'sandbox' && id === 'create' && method === 'POST') {
        if (typeof body.name !== 'string' || !body.name.trim()) return response({ error: 'Give the sample project a name.' }, 400)
        const fresh = createSampleProject()
        Object.assign(fresh, { name: body.name.trim(), client: typeof body.client === 'string' ? body.client.trim() : '', description: '', problem: '', target_user: '', outcome: '', open_questions: ['What outcome would make this project useful?'], stages: [], decisions: [], blockers: [], notes: [], actions: [], reminders: [], sessions: [], activity: [], inScope: [], outOfScope: [], rules: [], bugs: [], feedback: [], decision_versions: {}, documents: [], document_proposals: [], update_proposals: [], repository: { id: 'sample-repo-empty', name: 'Not connected', branch: '', head: '' }, integrations: { github: { authorized: false, account: 'demo-builder', repository: '', available_repositories: ['demo-builder/pilot-app', 'demo-builder/my-project'], permissions: ['Read repository metadata', 'Read commits & branches', 'Read pull requests & checks'], last_synced: null }, codex: { connected: false, pairing_code: 'MYLOG-PILOT-1042', paired_checkout: '', token_issued: false, last_report_at: null } } })
        fresh.documents = createDocumentFixture(fresh).filter(document => document.kind === 'brief')
        fresh.id = project.id
        project = fresh; checkpoint = null; record('Created a new isolated sample project in the sample slot.'); return response(project)
      }
      if (collection === 'recovery' && method === 'POST') {
        if (id === 'checkpoint') { project.recovery_checkpoint = true; checkpoint = structuredClone(project); return response(project) }
        if (id === 'restore') {
          if (!checkpoint) return response({ error: 'Save a checkpoint first. Reload and Reset clear checkpoints.' }, 409)
          const publications = project.sharing.publications
          project = structuredClone(checkpoint)
          // Recovery must not reactivate revoked links or roll back published access.
          project.sharing = { draft: null, publications }
          record('Restored local checkpoint; published links and revocations preserved.'); return response(project)
        }
      }
      const completionResult = changeCompletion(project, parts, method, body, record)
      if (completionResult) return response(completionResult.error ? { error: completionResult.error } : project, completionResult.status)
      const sharingResult = changeSharing(project, parts, method, body, record)
      if (sharingResult) return response(sharingResult.error ? { error: sharingResult.error } : sharingResult.data || project, sharingResult.status)
      const documentResult = changeDocument(project, parts, method, body, record)
      if (documentResult) return response(documentResult.error ? { error: documentResult.error } : project, documentResult.status)
      if (collection === 'sessions') {
        if (action || parts.length > 2) return response({ error: 'Unsupported session action.' }, 405)
        const session = project.sessions.find(item => item.id === id)
        if (id && !session) return missing()
        if (!((method === 'POST' && !id) || (method === 'PATCH' && id))) return response({ error: 'Unsupported session action.' }, 405)
        const keys = ['objective', 'reported_work', 'discoveries', 'blockers', 'remaining_work']
        if (!projectTasks(project).some(task => task.id === body.task_id) || keys.some(key => typeof body[key] !== 'string') || !body.objective.trim()) return response({ error: 'Choose a current task and enter a session objective and text fields.' }, 400)
        const values = Object.fromEntries(keys.map(key => [key, body[key].trim()]))
        if (session) {
          Object.assign(session, values, { task_id: body.task_id, revision: session.revision + 1, edited_by: 'developer' })
        } else project.sessions.push({ ...values, task_id: body.task_id, id: `sample-${crypto.randomUUID()}`, source: 'developer', date: SAMPLE_DATE, status: 'active', started_at: new Date().toISOString(), revision: 0 })
        const saved = session || project.sessions.at(-1)
        record(`Session ${session ? 'updated' : 'recorded'}: ${saved.objective}`, { task_id: saved.task_id, session_id: saved.id })
        return response(project)
      }
      if (['notes', 'actions', 'reminders'].includes(collection)) {
        const invalid = message => response({ error: message }, 400)
        const text = value => typeof value === 'string' && Boolean(value.trim())
        const validDate = value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value
        const newId = () => `sample-${crypto.randomUUID()}`
        const item = project[collection].find(entry => entry.id === id)
        if (id && !item) return missing()
        if (collection === 'notes') {
          if ((method === 'POST' && !id) || (method === 'PATCH' && id && !action)) {
            if (!text(body.title) || !validDate(body.date) || ['participants', 'body', 'open_questions'].some(key => typeof body[key] !== 'string')) return invalid('Enter a title, valid meeting date and text fields.')
            const fields = Object.fromEntries(['title', 'date', 'participants', 'body', 'open_questions'].map(key => [key, body[key].trim()]))
            if (item) Object.assign(item, fields)
            else project.notes.push({ ...fields, id: newId() })
            record(`Meeting note ${item ? 'updated' : 'created'}: ${fields.title}`, { note_id: item?.id || project.notes.at(-1).id })
            return response(project)
          }
          if (method === 'POST' && action === 'sample-actions') {
            if (!item.sample_actions_created) {
              for (const title of ['Agree the accepted CSV date formats', 'Review invalid-row messages with the client']) project.actions.push({ id: newId(), note_id: id, title, description: 'Deterministic walkthrough suggestion; review against your meeting before approving.', status: 'pending', source: 'sample' })
              item.sample_actions_created = true
            }
            return response(project)
          }
        }
        if (collection === 'actions') {
          if (method === 'POST' && !id) {
            if (!project.notes.some(note => note.id === body.note_id) || !text(body.title) || typeof body.description !== 'string') return invalid('Choose a meeting and give the action a title and description.')
            project.actions.push({ id: newId(), note_id: body.note_id, title: body.title.trim(), description: body.description.trim(), status: 'pending', source: 'manual' })
            return response(project)
          }
          if (method === 'PATCH' && item && !action) {
            if (item.status !== 'pending') return response({ error: 'This action has already been reviewed.' }, 409)
            if (!text(body.title) || typeof body.description !== 'string') return invalid('Give the action a title and description.')
            Object.assign(item, { title: body.title.trim(), description: body.description.trim() })
            return response(project)
          }
          if (method === 'POST' && ['approve', 'reject'].includes(action)) {
            if (item.status !== 'pending') return response(project)
            const milestone = project.stages[0]?.milestones[0]
            if (action === 'approve' && !milestone) return response({ error: 'Add a stage and milestone before approving an action.' }, 409)
            if (action === 'approve') {
              const task = { id: newId(), title: item.title, description: item.description, source_note_id: item.note_id, source_action_id: item.id, acceptance_criteria: [], dependencies: [], priority: 'normal', due_date: '', work_status: 'planned', verification_status: 'not_run', revision: 0, completed: false }
              milestone.tasks.push(task); item.task_id = task.id; normalise(); project.stages[0].complete = false
            }
            item.status = action === 'approve' ? 'approved' : 'rejected'
            record(`Meeting action ${item.status}: ${item.title}`, { task_id: item.task_id, note_id: item.note_id })
            return response(project)
          }
        }
        if (collection === 'reminders') {
          const validSchedule = () => {
            if (!validDate(body.date) || typeof body.time !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(body.time)) return false
            try { new Intl.DateTimeFormat('en', { timeZone: body.timezone }); return text(body.timezone) } catch { return false }
          }
          if (method === 'POST' && !id) {
            if (!projectTasks(project).some(task => task.id === body.task_id) || !text(body.title) || !validSchedule()) return invalid('Choose an existing task, title, valid date, time and timezone.')
            project.reminders.push({ id: newId(), task_id: body.task_id, title: body.title.trim(), date: body.date, time: body.time, timezone: body.timezone, status: 'scheduled' })
            return response(project)
          }
          if (method === 'POST' && item && action === 'edit') {
            if (item.status === 'cancelled' || !text(body.title) || !validSchedule()) return invalid('Enter a title and valid schedule for an active reminder.')
            Object.assign(item, { title: body.title.trim(), date: body.date, time: body.time, timezone: body.timezone, status: 'scheduled', needs_review: false })
            return response(project)
          }
          if (method === 'POST' && item) {
            const allowed = { due: ['scheduled', 'snoozed'], fail: ['due'], snooze: ['due', 'failed'], cancel: ['scheduled', 'due', 'snoozed', 'failed'] }
            if (!allowed[action]?.includes(item.status)) return response({ error: 'That transition is unavailable for this reminder.' }, 409)
            if (action === 'snooze') {
              if (!validSchedule()) return invalid('Choose a valid snooze date, time and timezone.')
              if (`${body.date}T${body.time}` <= `${item.date}T${item.time}` || body.timezone !== item.timezone) return invalid('Snooze to a later time in the same timezone.')
              Object.assign(item, { date: body.date, time: body.time })
            }
            item.status = { due: 'due', fail: 'failed', snooze: 'snoozed', cancel: 'cancelled' }[action]
            return response(project)
          }
        }
        return response({ error: 'Unsupported sample action.' }, 405)
      }
      if (collection === 'decisions' || collection === 'blockers') {
        const items = project[collection]
        if (method === 'POST' && !id) {
          const item = { ...body, id: `sample-${crypto.randomUUID()}`, date: '2026-10-31' }
          if (collection === 'decisions') project.decision_versions[item.id] = [{ ...item, revision: 1 }]
          items.push(item); record(`${collection === 'decisions' ? 'Decision' : 'Blocker'} recorded: ${item.title || item.description}`, { record_id: item.id }); return response(item, 201)
        }
        const index = items.findIndex(item => item.id === id)
        if (index < 0) return missing()
        if (method === 'DELETE') items.splice(index, 1)
        else if (method === 'PATCH') {
          if (collection === 'decisions') {
            for (const key of ['title', 'decision', 'reasoning', 'status']) if (key in body && typeof body[key] !== 'string') return response({ error: 'Decision fields must be text.' }, 400)
            const fields = Object.fromEntries(['title', 'decision', 'reasoning', 'status'].filter(key => key in body).map(key => [key, body[key]]))
            Object.assign(items[index], fields)
            const versions = project.decision_versions[id] ||= []
            versions.push({ ...items[index], revision: versions.length + 1 })
          } else Object.assign(items[index], body, { id })
        }
        else return response({ error: 'Unsupported sample action.' }, 405)
        record(`${collection === 'decisions' ? 'Decision' : 'Blocker'} ${method === 'DELETE' ? 'removed' : 'updated'}.`, { record_id: id })
        return response(project)
      }
      if (collection === 'members') {
        project.members ||= [{ id: 'member-owner', name: 'You (Owner)', role: 'Builder' }]
        if (method === 'POST' && !id) {
          const name = typeof body.name === 'string' ? body.name.trim() : ''
          if (!name) return response({ error: 'Enter a teammate name.' }, 400)
          if (project.members.some(m => m.name.toLowerCase() === name.toLowerCase())) return response({ error: 'That collaborator is already in the workspace roster.' }, 409)
          const member = { id: `member-${crypto.randomUUID().slice(0, 8)}`, name, role: typeof body.role === 'string' && body.role.trim() ? body.role.trim() : 'Collaborator' }
          project.members.push(member)
          record(`Collaborator added to project roster: ${member.name}`, { source: 'developer' })
          return response(project, 201)
        }
        if (method === 'DELETE' && id) {
          const target = project.members.find(m => m.id === id)
          if (!target) return missing()
          project.members = project.members.filter(m => m.id !== id)
          for (const task of projectTasks(project)) if (task.assignee === target.name) task.assignee = ''
          record(`Collaborator removed from project roster: ${target.name}`, { source: 'developer' })
          return response(project)
        }
        return response({ error: 'Unsupported member action.' }, 405)
      }
      if (collection === 'stages') {
        if (method === 'POST' && !id) {
          const stageId = `sample-${crypto.randomUUID()}`
          const task = { id: `${stageId}-task`, title: body.taskTitle, completed: false, description: '', acceptance_criteria: [], priority: 'normal', due_date: '', work_status: 'planned', verification_status: 'not_run', dependencies: [], decision_ids: [], assignee: '', tags: [], estimate: '', archived: false, comments: [], attachments: [], revision: 0 }
          const stage = { id: stageId, name: body.name, complete: false, milestone: body.milestoneName, tasks: [task], milestones: [{ id: `${stageId}-milestone`, name: body.milestoneName, tasks: [task] }] }
          project.stages.push(stage); return response(stage, 201)
        }
        const stageIdx = project.stages.findIndex(s => s.id === id)
        const stage = project.stages[stageIdx]
        if (!stage) return missing()
        if (action === 'reorder' && method === 'POST') {
          const nextIdx = body.direction === 'up' ? stageIdx - 1 : body.direction === 'down' ? stageIdx + 1 : -1
          if (nextIdx >= 0 && nextIdx < project.stages.length) {
            const [moved] = project.stages.splice(stageIdx, 1)
            project.stages.splice(nextIdx, 0, moved)
            record(`Reordered stage: ${moved.name}`, { source: 'developer' })
          }
          return response(project)
        }
        if (action === 'tasks' && method === 'POST') {
          const task = { id: `sample-${crypto.randomUUID()}`, title: body.title, completed: false, description: '', acceptance_criteria: [], priority: 'normal', due_date: '', work_status: 'planned', verification_status: 'not_run', dependencies: [], decision_ids: [], assignee: '', tags: [], estimate: '', archived: false, comments: [], attachments: [], revision: 0 }
          stage.milestones[0].tasks.push(task); normalise(); stage.complete = false; return response(task, 201)
        }
        if (method === 'DELETE' && !action) project.stages = project.stages.filter(s => s.id !== id)
        else if (method === 'PATCH' && action === 'toggle-complete') stage.complete = Boolean(body.complete)
        else if (method === 'PATCH' && !action) stage.name = body.name
        else return response({ error: 'Unsupported sample action.' }, 405)
        return response(project)
      }
      if (collection === 'tasks' && id === 'bulk' && method === 'POST') {
        const ids = Array.isArray(body.task_ids) ? body.task_ids : []
        if (!ids.length) return response({ error: 'Select at least one task for bulk update.' }, 400)
        let updated = 0
        if (body.action === 'move_stage') {
          const targetStage = project.stages.find(s => s.id === body.value)
          if (!targetStage) return response({ error: 'Select a destination stage.' }, 400)
          const movedTasks = []
          for (const stage of project.stages) {
            for (const m of stage.milestones) {
              const keep = []
              for (const t of m.tasks) {
                if (ids.includes(t.id)) { movedTasks.push(t); updated++ }
                else keep.push(t)
              }
              m.tasks = keep
            }
          }
          targetStage.milestones[0].tasks.push(...movedTasks)
          normalise()
          for (const stage of project.stages) stage.complete = stage.tasks.length > 0 && stage.tasks.every(t => t.work_status === 'accepted_done')
        } else {
          for (const stage of project.stages) {
            for (const m of stage.milestones) {
              for (const task of m.tasks) {
                if (!ids.includes(task.id)) continue
                if (body.action === 'status' && Object.hasOwn(WORK_STATES, body.value)) {
                  task.work_status = body.value
                  task.completed = task.work_status === 'accepted_done'
                } else if (body.action === 'priority' && ['low', 'normal', 'high'].includes(body.value)) {
                  task.priority = body.value
                } else if (body.action === 'assignee' && typeof body.value === 'string') {
                  task.assignee = body.value.trim()
                } else if (body.action === 'archive') {
                  task.archived = true
                } else if (body.action === 'unarchive') {
                  task.archived = false
                } else {
                  return response({ error: 'Choose a valid bulk update action.' }, 400)
                }
                task.revision = (task.revision || 0) + 1
                updated++
              }
            }
            stage.tasks = stage.milestones.flatMap(m => m.tasks)
            stage.complete = stage.tasks.length > 0 && stage.tasks.every(t => t.work_status === 'accepted_done')
          }
        }
        record(`Bulk updated ${updated} task(s) (${body.action}).`, { source: 'developer' })
        return response(project)
      }
      if (collection === 'tasks' || collection === 'milestones') {
        const subId = parts[3]
        for (const stage of project.stages) for (const milestone of stage.milestones) {
          if (collection === 'milestones' && milestone.id === id && method === 'PATCH') { milestone.name = body.name; stage.milestone = body.name; return response(milestone) }
          const taskIdx = milestone.tasks.findIndex(t => t.id === id)
          const task = milestone.tasks[taskIdx]
          if (collection !== 'tasks' || !task) continue
          if (action === 'move' && method === 'POST') {
            if (body.target_stage_id && body.target_stage_id !== stage.id) {
              const targetStage = project.stages.find(s => s.id === body.target_stage_id)
              if (!targetStage) return response({ error: 'Choose a valid destination stage.' }, 400)
              milestone.tasks.splice(taskIdx, 1)
              targetStage.milestones[0].tasks.push(task)
              normalise()
              stage.complete = stage.tasks.length > 0 && stage.tasks.every(t => t.work_status === 'accepted_done')
              targetStage.complete = targetStage.tasks.length > 0 && targetStage.tasks.every(t => t.work_status === 'accepted_done')
              record(`Moved task "${task.title}" to stage "${targetStage.name}".`, { task_id: task.id })
              return response(project)
            }
            const nextIdx = body.direction === 'up' ? taskIdx - 1 : body.direction === 'down' ? taskIdx + 1 : -1
            if (nextIdx >= 0 && nextIdx < milestone.tasks.length) {
              const [moved] = milestone.tasks.splice(taskIdx, 1)
              milestone.tasks.splice(nextIdx, 0, moved)
              normalise()
            }
            return response(project)
          }
          if (action === 'comments') {
            task.comments ||= []
            if (method === 'POST' && !subId) {
              const commentText = typeof body.text === 'string' ? body.text.trim() : ''
              if (!commentText) return response({ error: 'Enter a comment before posting.' }, 400)
              const author = typeof body.author === 'string' && body.author.trim() ? body.author.trim() : 'You (Owner)'
              task.comments.push({ id: `sample-comment-${crypto.randomUUID().slice(0, 8)}`, author, text: commentText, created_at: new Date().toISOString() })
              task.revision = (task.revision || 0) + 1
              record(`Comment added on "${task.title}" by ${author}.`, { task_id: task.id })
              return response(project, 201)
            }
            if (method === 'DELETE' && subId) {
              task.comments = task.comments.filter(c => c.id !== subId)
              task.revision = (task.revision || 0) + 1
              return response(project)
            }
            return response({ error: 'Unsupported comment action.' }, 405)
          }
          if (action === 'attachments') {
            task.attachments ||= []
            if (method === 'POST' && !subId) {
              const name = typeof body.name === 'string' ? body.name.trim() : ''
              const kind = ['image', 'link', 'log'].includes(body.kind) ? body.kind : 'link'
              const url = typeof body.url === 'string' ? body.url.trim() : ''
              const note = typeof body.note === 'string' ? body.note.trim() : ''
              if (!name || (!url && !note)) return response({ error: 'Provide an attachment label and a link, screenshot, or snippet.' }, 400)
              if (url.startsWith('data:') && url.length > 360000) return response({ error: 'Choose an image smaller than 250 KB for browser storage.' }, 400)
              task.attachments.push({ id: `sample-att-${crypto.randomUUID().slice(0, 8)}`, name, kind, url, note, created_at: new Date().toISOString() })
              task.revision = (task.revision || 0) + 1
              record(`Attachment added on "${task.title}": ${name}`, { task_id: task.id })
              return response(project, 201)
            }
            if (method === 'DELETE' && subId) {
              task.attachments = task.attachments.filter(a => a.id !== subId)
              task.revision = (task.revision || 0) + 1
              return response(project)
            }
            return response({ error: 'Unsupported attachment action.' }, 405)
          }
          if (method === 'PATCH') {
            if ('title' in body && (typeof body.title !== 'string' || !body.title.trim())) return response({ error: 'Give the task a title.' }, 400)
            if ('description' in body && typeof body.description !== 'string') return response({ error: 'The task outcome must be text.' }, 400)
            if ('completed' in body && typeof body.completed !== 'boolean') return response({ error: 'Completion must be true or false.' }, 400)
            if (body.work_status && !Object.hasOwn(WORK_STATES, body.work_status)) return response({ error: 'Choose a valid work status.' }, 400)
            if (body.priority && !['low', 'normal', 'high'].includes(body.priority)) return response({ error: 'Choose a valid priority.' }, 400)
            if ('estimate' in body && !EFFORT_SIZES.includes(body.estimate)) return response({ error: 'Choose a valid effort size.' }, 400)
            if ('assignee' in body && typeof body.assignee !== 'string') return response({ error: 'Assignee must be text.' }, 400)
            if ('archived' in body && typeof body.archived !== 'boolean') return response({ error: 'Archived must be true or false.' }, 400)
            if ('tags' in body && (!Array.isArray(body.tags) || body.tags.some(t => typeof t !== 'string'))) return response({ error: 'Tags must be a list of labels.' }, 400)
            if ('due_date' in body && body.due_date && (!/^\d{4}-\d{2}-\d{2}$/.test(body.due_date) || Number.isNaN(Date.parse(body.due_date)) || new Date(body.due_date).toISOString().slice(0, 10) !== body.due_date)) return response({ error: 'Choose a valid date.' }, 400)
            if ('dependencies' in body && (!Array.isArray(body.dependencies) || body.dependencies.some(other => other === id || !projectTasks(project).some(t => t.id === other)))) return response({ error: 'Dependencies must refer to other tasks in this sample.' }, 400)
            if ('dependencies' in body && createsDependencyCycle(projectTasks(project), id, body.dependencies)) return response({ error: 'These dependencies form a circular dependency. Remove a link so the tasks can proceed in order.' }, 400)
            if ('acceptance_criteria' in body && (!Array.isArray(body.acceptance_criteria) || body.acceptance_criteria.some(item => typeof item !== 'string'))) return response({ error: 'Acceptance criteria must be text.' }, 400)
            if ('criteria_checks' in body && (!Array.isArray(body.criteria_checks) || body.criteria_checks.some(item => !['unverified', 'verified', 'failing'].includes(item)))) return response({ error: 'Invalid criterion verification state.' }, 400)
            if ('decision_ids' in body && (!Array.isArray(body.decision_ids) || body.decision_ids.some(did => !project.decisions.some(d => d.id === did)))) return response({ error: 'Linked decisions must exist in this project.' }, 400)
            if ('due_date' in body && body.due_date !== task.due_date) for (const reminder of project.reminders) if (reminder.task_id === id && reminder.status !== 'cancelled') reminder.needs_review = true
            for (const key of ['title', 'description', 'priority', 'due_date', 'dependencies', 'decision_ids', 'acceptance_criteria', 'criteria_checks', 'work_status', 'assignee', 'estimate', 'archived']) if (key in body) task[key] = body[key]
            if ('tags' in body) task.tags = [...new Set(body.tags.map(t => t.trim().toLowerCase()).filter(Boolean))]
            if ('completed' in body) task.work_status = body.completed ? 'accepted_done' : 'planned'
            task.completed = task.work_status === 'accepted_done'
            task.revision = (task.revision || 0) + 1
            record(`Task updated: ${task.title} · ${WORK_STATES[task.work_status] || 'Not started'}`, { task_id: task.id })
            // Work edits cannot create or alter verification evidence.
          }
          else if (method === 'DELETE') milestone.tasks = milestone.tasks.filter(t => t.id !== id)
          else return response({ error: 'Unsupported sample action.' }, 405)
          normalise(); stage.complete = stage.tasks.length > 0 && stage.tasks.every(t => t.work_status === 'accepted_done')
          return response(project)
        }
        return missing()
      }
      return response({ error: 'This part of the prototype is not implemented yet. No external request was sent.' }, 409)
    },
  }
}

export function routeWorkspaceRequest(sample, selectedId, network, url, options) {
  if (sample && selectedId && String(url).startsWith(`/api/projects/${selectedId}/`)) return sample.request(url, options)
  if (sample && selectedId && String(url) === `/api/projects/${selectedId}` && options?.method !== 'DELETE') return sample.request(url, options)
  return network(url, options)
}
