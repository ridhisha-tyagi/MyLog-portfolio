import { createSampleProject, createSampleWorkspace } from '../prototype/workspace.js'
import { SIMULATION_IDS } from '../prototype/simulations.js'
import { processLillyMessage } from '../prototype/assistant.js'
import { createDocumentFixture } from '../prototype/documents.js'

export const STORAGE_KEY = 'mylog-portfolio-v1'
const response = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } })

const STARTER_TEMPLATES = {
  saas: {
    phase: 'MVP Build',
    inScope: ['Core user onboarding and primary workflow', 'Persistent workspace data model', 'Automated validation on critical inputs'],
    outOfScope: ['Multi-tenant enterprise billing in v1', 'Mobile native apps before web MVP ships'],
    rules: ['Keep schema changes documented in ADRs before implementation.', 'Do not mark tasks accepted done without verifying current-commit checks.'],
    stages: [
      {
        name: 'Stage 1 · Core Architecture & Data Model',
        milestone: 'Foundation Ready',
        tasks: [
          { title: 'Define schema and API contracts', priority: 'high', criteria: ['Schema documented in Knowledge', 'Primary validation rules specified'] },
          { title: 'Build authentication & primary workspace shell', priority: 'normal', criteria: ['Sign-in / empty state handles errors cleanly'] },
        ],
      },
      {
        name: 'Stage 2 · Core User Loop & Verification',
        milestone: 'Beta Testable',
        tasks: [
          { title: 'Implement primary user action and persistence', priority: 'high', criteria: ['Happy path and malformed input tests pass'] },
        ],
      },
    ],
    decision: { title: 'Keep v1 single-user focused', decision: 'Ship single-workspace flow before team RBAC.', reasoning: 'Validates core value loop faster with lower complexity.' },
  },
  cli: {
    phase: 'Prototype',
    inScope: ['Deterministic CLI flags and exit codes', 'Clear human and --json output modes', 'Offline config parsing'],
    outOfScope: ['Interactive TUI dashboard in v1', 'Telemetry or background daemon'],
    rules: ['Exit non-zero on invalid flags or failed checks.', 'Write machine output to stdout and diagnostics to stderr.'],
    stages: [
      {
        name: 'Stage 1 · Command Parser & Config',
        milestone: 'CLI Skeleton',
        tasks: [
          { title: 'Parse core subcommands and --help / --json flags', priority: 'high', criteria: ['Help output matches documented flags', 'Unknown commands return exit code 2'] },
        ],
      },
      {
        name: 'Stage 2 · Execution & Edge-Case Tests',
        milestone: 'Release Ready',
        tasks: [
          { title: 'Add integration tests for non-happy paths', priority: 'normal', criteria: ['Missing config and malformed input tests pass'] },
        ],
      },
    ],
    decision: { title: 'Zero hidden network calls in CLI', decision: 'Run locally unless an explicit remote flag is passed.', reasoning: 'Preserves predictable offline developer workflows.' },
  },
  extension: {
    phase: 'Extension Prototype',
    inScope: ['Manifest V3 popup / sidepanel UI', 'Minimal host permissions on activeTab', 'Local storage persistence'],
    outOfScope: ['Broad <all_urls> content script injection', 'External analytics SDKs'],
    rules: ['Request minimum permissions needed for Manifest V3 review.', 'Keep background service worker stateless across restarts.'],
    stages: [
      {
        name: 'Stage 1 · Manifest V3 & Storage',
        milestone: 'Loadable Extension',
        tasks: [
          { title: 'Configure manifest permissions and popup entrypoint', priority: 'high', criteria: ['Extension loads cleanly in Chromium developer mode'] },
        ],
      },
      {
        name: 'Stage 2 · Page Action & Error States',
        milestone: 'Store Submission Check',
        tasks: [
          { title: 'Handle restricted tabs and storage quota gracefully', priority: 'normal', criteria: ['Restricted chrome:// tabs show clear inline guidance'] },
        ],
      },
    ],
    decision: { title: 'Use chrome.storage.local without remote sync server', decision: 'Persist user extension state locally in browser storage.', reasoning: 'Avoids privacy policy overhead and backend maintenance.' },
  },
}

function buildTemplateData(templateId, idPrefix) {
  const tpl = STARTER_TEMPLATES[templateId]
  if (!tpl) return null
  const stages = tpl.stages.map((st, sIdx) => {
    const stageId = `${idPrefix}-stage-${sIdx + 1}`
    const tasks = st.tasks.map((task, tIdx) => ({
      id: `${stageId}-task-${tIdx + 1}`,
      title: task.title,
      completed: false,
      description: '',
      acceptance_criteria: task.criteria || [],
      criteria_checks: (task.criteria || []).map(() => 'unverified'),
      priority: task.priority || 'normal',
      due_date: '',
      work_status: 'planned',
      verification_status: 'not_run',
      dependencies: [],
      decision_ids: [],
      revision: 0,
    }))
    return {
      id: stageId,
      name: st.name,
      complete: false,
      milestone: st.milestone,
      tasks,
      milestones: [{ id: `${stageId}-m1`, name: st.milestone, tasks }],
    }
  })
  return {
    phase: tpl.phase,
    inScope: [...tpl.inScope],
    outOfScope: [...tpl.outOfScope],
    rules: [...tpl.rules],
    stages,
    decisions: tpl.decision ? [{
      id: `${idPrefix}-dec-1`,
      title: tpl.decision.title,
      decision: tpl.decision.decision,
      reasoning: tpl.decision.reasoning,
      status: 'active',
      date: new Intl.DateTimeFormat('sv-SE').format(),
    }] : [],
  }
}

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
  if (!workspaces.size) {
    for (const simId of SIMULATION_IDS) workspaces.set(simId, createSampleWorkspace(createSampleProject(simId)))
  }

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
      for (const simId of SIMULATION_IDS) workspaces.set(simId, createSampleWorkspace(createSampleProject(simId)))
      persist()
    },
    async request(url, options = {}) {
      const path = new URL(String(url), 'https://portfolio.local').pathname
      const method = (options.method || 'GET').toUpperCase()
      let body
      try { body = JSON.parse(options.body || '{}') } catch { return response({ error: 'Invalid form data.' }, 400) }
      if (path === '/api/health') return response({ hasApiKey: false, model: 'Portfolio simulation', ready: true })
      if (path === '/api/assistant/ask' && method === 'POST') {
        const snapshots = [...workspaces.values()].map(w => w.snapshot())
        const active = body.projectId ? snapshots.find(p => p.id === body.projectId) : null
        const outcome = processLillyMessage(String(body.text || ''), active, snapshots, body.uiContext || null)
        return response(outcome)
      }
      if (path === '/api/projects/import' && method === 'POST') {
        const incoming = body?.format === 'mylog-prototype-export-v1' && body.project ? body.project : (body?.project || body)
        if (!incoming || typeof incoming.name !== 'string' || !incoming.name.trim() || !Array.isArray(incoming.stages)) {
          return response({ error: 'Select a valid MyLog export JSON file containing project name and stages.' }, 400)
        }
        const id = `portfolio-${crypto.randomUUID()}`
        const base = createSampleProject()
        const imported = {
          ...base,
          ...incoming,
          id,
          isPrototype: true,
          name: `${incoming.name.trim()}`,
          activity: Array.isArray(incoming.activity) ? incoming.activity : [],
          decisions: Array.isArray(incoming.decisions) ? incoming.decisions : [],
          blockers: Array.isArray(incoming.blockers) ? incoming.blockers : [],
          notes: Array.isArray(incoming.notes) ? incoming.notes : [],
          actions: Array.isArray(incoming.actions) ? incoming.actions : [],
          reminders: Array.isArray(incoming.reminders) ? incoming.reminders : [],
          sessions: Array.isArray(incoming.sessions) ? incoming.sessions : [],
          inScope: Array.isArray(incoming.inScope) ? incoming.inScope : [],
          outOfScope: Array.isArray(incoming.outOfScope) ? incoming.outOfScope : [],
          rules: Array.isArray(incoming.rules) ? incoming.rules : [],
          bugs: Array.isArray(incoming.bugs) ? incoming.bugs : [],
          feedback: Array.isArray(incoming.feedback) ? incoming.feedback : [],
          documents: Array.isArray(incoming.documents) ? incoming.documents : createDocumentFixture({ ...base, ...incoming, id }),
        }
        workspaces.set(id, createSampleWorkspace(imported)); persist()
        return response(workspaces.get(id).snapshot(), 201)
      }
      if (path === '/api/projects') {
        if (method === 'GET') return response([...workspaces.values()].map(workspace => {
          const project = workspace.snapshot()
          return { ...project, total_stages: project.stages.length, completed_stages: project.stages.filter(item => item.complete).length }
        }))
        if (method === 'POST') {
          if (!body.name?.trim()) return response({ error: 'Enter a project name.' }, 400)
          const id = `portfolio-${crypto.randomUUID()}`
          const project = createSampleProject()
          const templateData = buildTemplateData(body.template, id)
          Object.assign(project, {
            id,
            name: body.name.trim(),
            description: typeof body.description === 'string' ? body.description.trim() : '',
            client: typeof body.client === 'string' ? body.client.trim() : '',
            phase: templateData?.phase || 'Planning',
            problem: typeof body.problem === 'string' ? body.problem.trim() : '',
            target_user: typeof body.target_user === 'string' ? body.target_user.trim() : '',
            outcome: typeof body.outcome === 'string' ? body.outcome.trim() : '',
            open_questions: [],
            stages: templateData?.stages || [],
            decisions: templateData?.decisions || [],
            blockers: [],
            notes: [],
            actions: [],
            reminders: [],
            sessions: [],
            activity: [],
            inScope: templateData?.inScope || [],
            outOfScope: templateData?.outOfScope || [],
            rules: templateData?.rules || [],
            bugs: [],
            feedback: [],
            decision_versions: {},
            documents: [],
            document_proposals: [],
            update_proposals: [],
            repository: { id: 'unconnected', name: 'Not connected', branch: '', head: '' },
            integrations: {
              github: {
                authorized: false,
                account: 'demo-builder',
                repository: '',
                available_repositories: ['demo-builder/pilot-app', `demo-builder/${body.name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'my-project'}`],
                permissions: ['Read repository metadata', 'Read commits & branches', 'Read pull requests & checks'],
                last_synced: null,
              },
              codex: {
                connected: false,
                pairing_code: `MYLOG-${Math.random().toString(36).slice(2, 6).toUpperCase()}-2026`,
                paired_checkout: '',
                token_issued: false,
                last_report_at: null,
              },
            },
          })
          project.documents = createDocumentFixture(project).filter(doc => doc.kind === 'brief')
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
