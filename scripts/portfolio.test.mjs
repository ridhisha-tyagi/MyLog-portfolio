import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createPortfolioStore, STORAGE_KEY } from '../src/portfolio/store.js'
import { buildSearchIndex } from '../src/prototype/search.js'
import { getStepProgress, buildOutcomeSummary } from '../src/prototype/walkthrough.js'
import { taskEvidence } from '../src/prototype/continuity.js'
import { projectTasks } from '../src/prototype/workspace.js'

const memory = () => {
  const data = new Map()
  return { getItem: key => data.get(key), setItem: (key, value) => data.set(key, value) }
}
const post = body => ({ method: 'POST', body: JSON.stringify(body) })

test('edits survive reload and workspace edits stay isolated', async () => {
  const storage = memory()
  const store = createPortfolioStore(storage)
  const [featured] = await (await store.request('/api/projects')).json()
  const created = await (await store.request('/api/projects', post({ name: 'New project' }))).json()
  assert.notEqual(created.id, featured.id)
  const result = await store.workspace(created.id).request(`/api/projects/${created.id}`, { method: 'PATCH', body: JSON.stringify({ problem: 'A clear problem' }) })
  assert.equal(result.status, 200)
  assert.equal(store.workspace(featured.id).snapshot().problem, featured.problem)
  const reopened = createPortfolioStore(storage)
  assert.equal(reopened.workspace(created.id).snapshot().problem, 'A clear problem')
  assert.ok(storage.getItem(STORAGE_KEY))
})

test('project deletion, local reset and unsupported requests stay inside the prototype', async () => {
  const store = createPortfolioStore(memory())
  const created = await (await store.request('/api/projects', post({ name: 'Disposable' }))).json()
  assert.equal((await store.request(`/api/projects/${created.id}`, { method: 'DELETE' })).status, 200)
  assert.equal((await store.request(`/api/projects/${created.id}`)).status, 404)
  assert.equal((await store.request('/api/projects/unknown/workspace')).status, 404)
  assert.equal((await store.request('https://external.example/api/private')).status, 409)
  store.reset()
  const resetProjects = await (await store.request('/api/projects')).json()
  assert.equal(resetProjects.length, 3)
  assert.deepEqual(resetProjects.map(p => p.id), ['sim-website', 'sim-tool', 'sim-product'])
})

test('unavailable local storage preserves an interactive session', async () => {
  const store = createPortfolioStore({ getItem() { throw new Error('denied') }, setItem() { throw new Error('denied') } })
  const created = await (await store.request('/api/projects', post({ name: 'Still usable' }))).json()
  assert.equal(store.storageAvailable, false)
  assert.equal(store.workspace(created.id).snapshot().name, 'Still usable')
})

test('three active simulations, tour controls, and Lilly Q&A vs edits work cleanly', async () => {
  const store = createPortfolioStore(memory())
  const projects = await (await store.request('/api/projects')).json()
  assert.equal(projects.length, 3)

  // Cross-project question via Landing Page Lilly endpoint
  const askRes = await store.request('/api/assistant/ask', post({ text: 'What is blocking RelayDesk or Northstar?' }))
  assert.equal(askRes.status, 200)
  const askOutcome = await askRes.json()
  assert.equal(askOutcome.mode, 'answer')
  assert.equal(askOutcome.proposal, null)
  assert.match(askOutcome.reply, /RelayDesk|Northstar/i)

  // Honest execution refusal
  const refuseRes = await store.request('/api/assistant/ask', post({ projectId: 'sim-tool', text: 'Run npm test and push to main' }))
  const refuseOutcome = await refuseRes.json()
  assert.equal(refuseOutcome.mode, 'refusal')
  assert.equal(refuseOutcome.proposal, null)
  assert.match(refuseOutcome.reply, /do not run code/i)

  // Active workspace edit proposal requires explicit Review approval
  const explainRes = await store.workspace('sim-tool').request('/api/projects/sim-tool/assistant/explain', post({
    text: 'Add task: test Windows UNC paths',
    allProjects: projects,
  }))
  assert.equal(explainRes.status, 200)
  const toolAfterDraft = store.workspace('sim-tool').snapshot()
  assert.equal(toolAfterDraft.update_proposals.length, 1)
  assert.equal(toolAfterDraft.chat_messages.length, 2)

  // Tour controls persist and individual simulation reset restores sim-tool cleanly
  await store.workspace('sim-tool').request('/api/projects/sim-tool/tour', post({ skip_step: 'adrs' }))
  assert.deepEqual(store.workspace('sim-tool').snapshot().tour_skipped, ['adrs'])
  await store.workspace('sim-tool').request('/api/projects/sim-tool/tour', post({ unskip_step: 'adrs' }))
  assert.deepEqual(store.workspace('sim-tool').snapshot().tour_skipped, [])
  await store.workspace('sim-tool').request('/api/projects/sim-tool/tour', post({ skip_step: 'adrs', dismissed: true }))
  assert.equal(store.workspace('sim-tool').snapshot().tour_dismissed, true)
  store.workspace('sim-tool').reset()
  assert.equal(store.workspace('sim-tool').snapshot().id, 'sim-tool')
  assert.equal(store.workspace('sim-tool').snapshot().update_proposals.length, 0)

  // What is MyLog? and What am I looking at? across landing and workspace tabs
  const whatIsMyLog = await (await store.request('/api/assistant/ask', post({ text: 'What is MyLog?' }))).json()
  assert.equal(whatIsMyLog.mode, 'answer')
  assert.equal(whatIsMyLog.proposal, null)
  assert.match(whatIsMyLog.reply, /MyLog.*development-memory/i)

  const welcomeView = await (await store.request('/api/assistant/ask', post({
    text: 'What am I looking at right now?',
    uiContext: { screen: 'welcome' },
  }))).json()
  assert.equal(welcomeView.mode, 'answer')
  assert.match(welcomeView.reply, /Welcome Page/i)

  const landingView = await (await store.request('/api/assistant/ask', post({
    text: 'What am I looking at right now?',
    uiContext: { screen: 'landing' },
  }))).json()
  assert.equal(landingView.mode, 'answer')
  assert.match(landingView.reply, /Workspaces Directory/i)

  const taskDetailView = await (await store.request('/api/assistant/ask', post({
    projectId: 'sim-product',
    text: 'Explain this screen',
    uiContext: { screen: 'plan', selectedTaskId: 'prod-task-assign' },
  }))).json()
  assert.equal(taskDetailView.mode, 'answer')
  assert.match(taskDetailView.reply, /Build team assignment & tag filter bar/i)

  const exportsView = await (await store.request('/api/assistant/ask', post({
    projectId: 'sim-website',
    text: 'What am I looking at?',
    uiContext: { screen: 'knowledge', knowledgeSubTab: 'exports' },
  }))).json()
  assert.equal(exportsView.mode, 'answer')
  assert.match(exportsView.reply, /\.cursorrules/i)
})

test('session search indexes reported_work across samples', () => {
  const store = createPortfolioStore(memory())
  const toolProj = store.workspace('sim-tool').snapshot()
  const idx = buildSearchIndex(toolProj)
  const hit = idx.find(entry => entry.kind === 'Coding Session' && entry.searchText.includes('secret matcher'))
  assert.ok(hit, 'buildSearchIndex must match session reported_work')
})

test('skipped walkthrough steps are labelled Skipped rather than Completed and reset cleanly', async () => {
  const store = createPortfolioStore(memory())
  const ws = store.workspace('sim-website')
  await ws.request('/api/projects/sim-website/tour', post({ skip_step: 'fix' }))
  let snap = ws.snapshot()
  const fixStep = snap.tour_steps.find(s => s.id === 'fix')
  const progress = getStepProgress(snap, fixStep)
  assert.equal(progress.completed, false)
  assert.equal(progress.skipped, true)
  assert.equal(progress.done, false)

  await ws.request('/api/projects/sim-website/tour', post({ reset: true }))
  snap = ws.snapshot()
  assert.deepEqual(snap.tour_skipped, [])
  assert.deepEqual(snap.tour_signals, [])
})

test('marketing website journey preserves failing evidence as stale and keeps owner acceptance separate', async () => {
  const store = createPortfolioStore(memory())
  const ws = store.workspace('sim-website')
  const req = (path, body = {}) => ws.request(`/api/projects/sim-website${path}`, post(body))

  await req('/tour', { complete_signal: 'inspected_blocker' })
  await req('/tour', { complete_signal: 'compared_claim' })
  await req('/story/fix', {})

  let snap = ws.snapshot()
  const ev = taskEvidence(snap, 'web-task-waitlist')
  assert.equal(ev.stale.some(e => e.result === 'failed'), true, 'prior failing check preserved as stale')
  assert.equal(ev.current.some(e => e.result === 'passed'), true, 'new commit has passing check')

  const waitlistTask = projectTasks(snap).find(t => t.id === 'web-task-waitlist')
  assert.equal(waitlistTask.work_status, 'reported_done', 'fix must not auto-accept owner completion')
  assert.equal(waitlistTask.completed, false)

  await req('/actions/web-act-1/approve', {})
  await req('/tour', { complete_signal: 'exported_handoff' })

  snap = ws.snapshot()
  for (const step of snap.tour_steps) {
    assert.equal(getStepProgress(snap, step).completed, true, `step ${step.id} should be completed`)
  }
  const outcome = buildOutcomeSummary(snap)
  assert.ok(outcome.changed.length >= 2)
  assert.ok(outcome.unresolved.some(u => /owner acceptance/i.test(u)))
  assert.ok(outcome.nextNeeds.length >= 1)
})

test('developer tool journey completes ADR, criteria, session resume, new evidence, and memory update', async () => {
  const store = createPortfolioStore(memory())
  const ws = store.workspace('sim-tool')
  const req = (path, body = {}) => ws.request(`/api/projects/sim-tool${path}`, post(body))

  await req('/tour', { complete_signal: 'inspected_adr' })
  await req('/tour', { complete_signal: 'checked_criteria' })
  const resumeRes = await req('/capture/resume', { session_id: 'tool-sess-1' })
  assert.equal(resumeRes.status, 200)
  await req('/story/fix', {})

  let snap = ws.snapshot()
  assert.equal(snap.sessions.find(s => s.id === 'tool-sess-1').status, 'active')
  assert.equal(taskEvidence(snap, 'tool-task-scan').stale.length, 1)
  assert.equal(projectTasks(snap).find(t => t.id === 'tool-task-scan').work_status, 'blocked')

  // Update project memory via Development status document proposal + approve
  await req('/documents/sample-doc-status/propose', {})
  snap = ws.snapshot()
  const docProp = snap.document_proposals.at(-1)
  assert.ok(docProp)
  await req(`/document-proposals/${docProp.id}/approve`, {})

  snap = ws.snapshot()
  for (const step of snap.tour_steps) {
    assert.equal(getStepProgress(snap, step).completed, true, `step ${step.id} should be completed`)
  }
})

test('SaaS product journey promotes bug once, requires both context & board movement, and separates review approval from accepted_done', async () => {
  const store = createPortfolioStore(memory())
  const ws = store.workspace('sim-product')
  const req = (path, body = {}) => ws.request(`/api/projects/sim-product${path}`, post(body))

  await req('/tour', { complete_signal: 'inspected_bugs' })
  await req('/bugs/prod-bug-scroll/promote', {})
  const countAfterFirst = projectTasks(ws.snapshot()).length
  await req('/bugs/prod-bug-scroll/promote', {})
  assert.equal(projectTasks(ws.snapshot()).length, countAfterFirst, 'repeat promote must not duplicate task')

  // Adding comment alone should not satisfy context_work
  await req('/tasks/prod-task-assign/comments', { author: 'You (Lead)', text: 'Verified tag normalization.' })
  let snap = ws.snapshot()
  assert.equal(getStepProgress(snap, snap.tour_steps.find(s => s.id === 'context_work')).completed, false)

  // Moving work status completes context_work
  await ws.request('/api/projects/sim-product/tasks/prod-task-keys', { method: 'PATCH', body: JSON.stringify({ work_status: 'in_progress' }) })

  // Approving Codex reported_done proposal must NOT mark completed = true
  await req('/proposals/prod-prop-1/approve', {})
  snap = ws.snapshot()
  const assignTask = projectTasks(snap).find(t => t.id === 'prod-task-assign')
  assert.equal(assignTask.work_status, 'reported_done')
  assert.equal(assignTask.completed, false, 'approving reported_done proposal must keep owner acceptance separate')

  await req('/tour', { complete_signal: 'exported_handoff' })
  snap = ws.snapshot()
  for (const step of snap.tour_steps) {
    assert.equal(getStepProgress(snap, step).completed, true, `step ${step.id} should be completed`)
  }
})

test('blank and imported workspaces stay isolated from sample tour steps and members', async () => {
  const store = createPortfolioStore(memory())
  const blank = await (await store.request('/api/projects', post({
    name: 'Fresh Blank App',
    template: 'blank',
    problem: 'Own problem',
  }))).json()

  assert.equal(blank.simulation_kind, null)
  assert.deepEqual(blank.tour_steps, [])
  assert.deepEqual(blank.members, [{ id: 'member-owner', name: 'You (Owner)', role: 'Builder' }])
  assert.deepEqual(blank.stages, [])

  const ws = store.workspace(blank.id)
  const stageRes = await ws.request(`/api/projects/${blank.id}/stages`, post({
    name: 'Foundation',
    milestoneName: 'First milestone',
    taskTitle: 'Set up repo',
  }))
  assert.equal(stageRes.status, 201)
  let snap = ws.snapshot()
  assert.equal(snap.stages.length, 1)
  assert.equal(snap.stages[0].tasks[0].title, 'Set up repo')
  assert.ok(snap.activity.some(e => /Stage added: Foundation/i.test(e.summary)))

  const noteRes = await ws.request(`/api/projects/${blank.id}/notes`, post({
    title: 'Kickoff call',
    date: '2026-12-05',
    participants: 'You (Owner)',
    body: 'Aligned on initial scope',
    open_questions: 'Confirm launch checklist',
    linked_task_id: snap.stages[0].tasks[0].id,
  }))
  assert.equal(noteRes.status, 200)
  snap = ws.snapshot()
  assert.equal(snap.notes[0].linked_task_id, snap.stages[0].tasks[0].id)

  const searchEntry = buildSearchIndex(snap).find(item => item.kind === 'Meeting Note')
  assert.ok(searchEntry, 'Meeting Note must be indexed in search')
  assert.equal(searchEntry.action.section, `meeting-${snap.notes[0].id}`)

  const imported = await (await store.request('/api/projects/import', post({
    name: 'External Workspace',
    stages: [{ id: 's1', name: 'Build', order: 0, milestone: { name: 'Alpha', status: 'planned' }, tasks: [] }],
  }))).json()
  assert.equal(imported.simulation_kind, null)
  assert.deepEqual(imported.tour_steps, [])
  assert.deepEqual(imported.members, [{ id: 'member-owner', name: 'You (Owner)', role: 'Builder' }])
  assert.equal(imported.stages.length, 1)
})
