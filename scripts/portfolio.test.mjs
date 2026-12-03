import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createPortfolioStore, STORAGE_KEY } from '../src/portfolio/store.js'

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



