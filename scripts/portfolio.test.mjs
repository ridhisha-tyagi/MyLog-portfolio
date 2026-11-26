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
  assert.equal((await (await store.request('/api/projects')).json()).length, 1)
})

test('unavailable local storage preserves an interactive session', async () => {
  const store = createPortfolioStore({ getItem() { throw new Error('denied') }, setItem() { throw new Error('denied') } })
  const created = await (await store.request('/api/projects', post({ name: 'Still usable' }))).json()
  assert.equal(store.storageAvailable, false)
  assert.equal(store.workspace(created.id).snapshot().name, 'Still usable')
})
