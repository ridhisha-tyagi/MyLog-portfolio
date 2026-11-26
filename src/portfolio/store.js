import { createSampleProject, createSampleWorkspace, SAMPLE_PROJECT_ID } from '../prototype/workspace.js'

export const STORAGE_KEY = 'mylog-portfolio-v1'
const response = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } })

export function createPortfolioStore(storage) {
  const workspaces = new Map()
  let storageAvailable = Boolean(storage)
  try {
    const saved = JSON.parse(storage?.getItem(STORAGE_KEY) || 'null')
    if (saved?.version === 1 && Array.isArray(saved.projects)) {
      for (const project of saved.projects) {
        if (typeof project.id === 'string' && Array.isArray(project.stages) && Array.isArray(project.activity)) {
          workspaces.set(project.id, createSampleWorkspace(project))
        }
      }
    }
  } catch { storageAvailable = false }
  if (!workspaces.size) workspaces.set(SAMPLE_PROJECT_ID, createSampleWorkspace())

  function persist() {
    try {
      storage?.setItem(STORAGE_KEY, JSON.stringify({ version: 1, projects: [...workspaces.values()].map(item => item.snapshot()) }))
      storageAvailable = Boolean(storage)
    } catch { storageAvailable = false }
    globalThis.dispatchEvent?.(new Event('portfolio-saved'))
  }
  const wrap = workspace => ({
    snapshot: () => workspace.snapshot(),
    reset() { const result = workspace.reset(); persist(); return result },
    updateScope(changes) { const result = workspace.updateScope(changes); persist(); return result },
    async request(url, options) { const result = await workspace.request(url, options); if (result.ok && options?.method && options.method !== 'GET') persist(); return result },
  })
  return {
    get storageAvailable() { return storageAvailable },
    workspace(id) { const workspace = workspaces.get(id); return workspace ? wrap(workspace) : null },
    reset() {
      workspaces.clear()
      workspaces.set(SAMPLE_PROJECT_ID, createSampleWorkspace())
      persist()
    },
    async request(url, options = {}) {
      const path = new URL(String(url), 'https://portfolio.local').pathname
      const method = (options.method || 'GET').toUpperCase()
      let body
      try { body = JSON.parse(options.body || '{}') } catch { return response({ error: 'Invalid form data.' }, 400) }
      if (path === '/api/health') return response({ hasApiKey: false, model: 'Portfolio simulation', ready: true })
      if (path === '/api/projects') {
        if (method === 'GET') return response([...workspaces.values()].map(workspace => {
          const project = workspace.snapshot()
          return { ...project, total_stages: project.stages.length, completed_stages: project.stages.filter(item => item.complete).length }
        }))
        if (method === 'POST') {
          if (!body.name?.trim()) return response({ error: 'Enter a project name.' }, 400)
          const id = `portfolio-${crypto.randomUUID()}`
          const project = createSampleProject()
          Object.assign(project, { id, name: body.name.trim(), description: body.description || '', client: '', phase: 'Planning', problem: '', target_user: '', outcome: '', open_questions: [], stages: [], decisions: [], blockers: [], notes: [], actions: [], reminders: [], sessions: [], activity: [], inScope: [], outOfScope: [], rules: [], bugs: [], feedback: [], decision_versions: {}, documents: [], document_proposals: [], repository: { id: 'unconnected', name: 'Not connected', branch: '', head: '' } })
          workspaces.set(id, createSampleWorkspace(project)); persist()
          return response(project, 201)
        }
      }
      const match = /^\/api\/projects\/([^/]+)(\/.*)?$/.exec(path)
      if (match) {
        const workspace = workspaces.get(match[1])
        if (!workspace) return response({ error: 'Workspace not found.' }, 404)
        if (!match[2] && method === 'DELETE') {
          workspaces.delete(match[1]); persist(); return response({ ok: true })
        }
        return wrap(workspace).request(path, options)
      }
      return response({ error: 'This integration is simulated in the portfolio. No external request was sent.' }, 409)
    },
  }
}

let storage
try { storage = globalThis.localStorage } catch {}
export const portfolioStore = createPortfolioStore(storage)
