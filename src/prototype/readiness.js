import { pendingReviews } from './reviews.js'

export function createsDependencyCycle(tasks, id, dependencies) {
  const graph = new Map(tasks.map(task => [task.id, task.id === id ? dependencies : task.dependencies || []]))
  const walk = (node, seen) => node === id || (!seen.has(node) && (seen.add(node), (graph.get(node) || []).some(next => walk(next, seen))))
  return dependencies.some(dependency => walk(dependency, new Set()))
}

export function completenessGuidance(project) {
  const tasks = (project.stages || []).flatMap(stage => (stage.milestones || []).flatMap(milestone => milestone.tasks || []))
  const githubConnected = project.integrations?.github?.authorized
  return [
    { id: 'sample-check-0', target: 'knowledge', issues: [...(!project.problem?.trim() ? ['Problem is not defined.'] : []), ...(!project.target_user?.trim() ? ['Intended user is not defined.'] : []), ...(!project.outcome?.trim() ? ['Desired outcome is not defined.'] : []), ...(!(project.inScope || []).length ? ['No in-scope items recorded.'] : []), ...(project.open_questions || []).map(question => `Open question: ${question}`)] },
    { id: 'sample-check-1', target: 'plan', issues: tasks.length ? tasks.flatMap(task => [...(!task.acceptance_criteria?.length ? [`Missing criteria: ${task.title}`] : []), ...(task.dependencies || []).filter(id => tasks.find(item => item.id === id)?.work_status !== 'accepted_done').map(id => `Unaccepted or missing dependency for ${task.title}: ${tasks.find(item => item.id === id)?.title || id}`)]) : ['No tasks recorded.'] },
    { id: 'sample-check-2', target: 'activity', issues: [...(!githubConnected ? ['No read-only repository source connected yet.'] : []), ...(project.bugs || []).filter(bug => bug.status !== 'closed').map(bug => `Unresolved bug: ${bug.title}`), ...tasks.filter(task => (project.activity || []).some(event => event.task_id === task.id && event.kind === 'test_result' && event.commit === project.repository?.head && event.result === 'failed')).map(task => `Current-commit test failure: ${task.title}`), ...tasks.filter(task => !(project.activity || []).some(event => event.task_id === task.id && event.kind === 'test_result' && event.commit === project.repository?.head && event.result === 'passed')).map(task => `No passing evidence at current commit: ${task.title}`)] },
    { id: 'sample-check-3', target: 'utilities', issues: [...(!project.recovery_checkpoint ? ['No recovery checkpoint saved.'] : []), 'Review the exact recipient projection before sharing; internal notes and logs remain private by default.'] },
  ]
}

const STOP_WORDS = new Set([
  'that', 'with', 'this', 'from', 'into', 'have', 'will', 'should', 'could', 'about',
  'more', 'only', 'when', 'what', 'they', 'them', 'some', 'than', 'been', 'were',
  'also', 'after', 'before', 'without', 'must', 'never', 'user', 'users', 'data',
  'project', 'system', 'feature', 'support', 'using', 'build', 'work', 'need',
])

function normalizeToken(word) {
  if (word.endsWith('ions') && word.length > 6) return word.slice(0, -1)
  if (word.endsWith('s') && !word.endsWith('ss') && word.length > 4) return word.slice(0, -1)
  return word
}

function tokenize(text) {
  return [...new Set(
    String(text || '')
      .toLowerCase()
      .replace(/[^a-z0-9\s-]/g, ' ')
      .split(/\s+/)
      .filter(word => word.length >= 4 && !STOP_WORDS.has(word))
      .map(normalizeToken)
  )]
}

export function detectScopeContradictions(project, text) {
  const source = String(text || '').trim()
  if (!project || !source) return []
  const normalized = source.toLowerCase()
  const tokens = tokenize(source)
  const warnings = []
  const seen = new Set()

  for (const item of project.outOfScope || []) {
    const ruleText = String(item || '').trim()
    if (!ruleText) continue
    const ruleTokens = tokenize(ruleText)
    const overlap = ruleTokens.filter(token => tokens.includes(token))
    if (normalized.includes(ruleText.toLowerCase()) || overlap.length >= 2 || (ruleTokens.length === 1 && overlap.length === 1)) {
      const key = `oos:${ruleText}`
      if (!seen.has(key)) {
        seen.add(key)
        warnings.push({
          kind: 'out_of_scope',
          rule: ruleText,
          message: `Potential scope creep against Out-of-Scope boundary: "${ruleText}"`,
        })
      }
    }
  }

  const exclusionPattern = /\b(no|never|must not|avoid|instead of|without|read-only|local-only|browser-only|manual)\b/i
  for (const dec of project.decisions || []) {
    if (dec.status !== 'active') continue
    const decSummary = `${dec.title || ''} ${dec.decision || ''}`.trim()
    if (!exclusionPattern.test(decSummary)) continue
    const decTokens = tokenize(decSummary)
    const overlap = decTokens.filter(token => tokens.includes(token))
    if (overlap.length >= 2) {
      const key = `adr:${dec.id}`
      if (!seen.has(key)) {
        seen.add(key)
        warnings.push({
          kind: 'adr_tension',
          rule: dec.title,
          message: `Check against active ADR "${dec.title}": ${dec.decision}`,
        })
      }
    }
  }

  return warnings
}

export function sessionDeltaDigest(project) {
  if (!project) return null
  const sessions = project.sessions || []
  const latestSession = sessions.at(-1) || null
  const activity = project.activity || []
  const head = project.repository?.head
  const tasks = (project.stages || []).flatMap(stage => (stage.milestones || []).flatMap(milestone => milestone.tasks || []))

  const recentEvents = latestSession
    ? activity.filter(event => !latestSession.date || String(event.date || '') >= String(latestSession.date))
    : activity.slice(-5)

  const newCommits = recentEvents.filter(event => event.kind === 'commit')
  const failedTests = activity.filter(event =>
    event.kind === 'test_result' &&
    event.result === 'failed' &&
    (!head || event.commit === head)
  )
  const unacceptedClaims = activity.filter(event =>
    event.kind === 'completion_claim' &&
    tasks.some(task => task.id === event.task_id && task.work_status !== 'accepted_done')
  )
  const openBugs = (project.bugs || []).filter(bug => bug.status !== 'closed')
  const pendingReviewCount = pendingReviews(project).length

  return {
    latestSession,
    recentEvents,
    newCommits,
    failedTests,
    unacceptedClaims,
    openBugs,
    pendingReviewCount,
  }
}

export function formatSessionDuration(totalSeconds) {
  const safe = Math.max(0, Math.floor(Number(totalSeconds) || 0))
  const hours = Math.floor(safe / 3600)
  const minutes = Math.floor((safe % 3600) / 60)
  const seconds = safe % 60
  if (hours > 0) {
    return `${hours}h ${String(minutes).padStart(2, '0')}m`
  }
  return `${minutes}m ${String(seconds).padStart(2, '0')}s`
}

export function computeProjectHealth(project, nowMs = Date.now(), fallbackMountMs = null) {
  const stages = project?.stages || []
  const tasks = stages.flatMap(stage => (stage.milestones || []).flatMap(milestone => milestone.tasks || []))
  const isSample = project?.isPrototype === true
  const completedTasks = tasks.filter(task => isSample ? task.work_status === 'accepted_done' : Boolean(task.completed)).length
  const totalTasks = tasks.length
  const completedStages = stages.filter(stage => stage.complete).length
  const totalStages = stages.length

  const completionPercent = totalTasks > 0
    ? Math.round((completedTasks / totalTasks) * 100)
    : (totalStages > 0 ? Math.round((completedStages / totalStages) * 100) : 0)

  const openBlockers = project?.blockers?.length || 0
  const openBugs = (project?.bugs || []).filter(bug => bug.status !== 'closed').length
  const head = project?.repository?.head
  const failedChecks = (project?.activity || []).filter(event =>
    event.kind === 'test_result' &&
    event.result === 'failed' &&
    (!head || event.commit === head)
  ).length

  const sessions = project?.sessions || []
  const latestSession = sessions.at(-1) || null
  const sessionState = !latestSession
    ? 'idle'
    : (latestSession.status === 'interrupted' ? 'paused' : 'active')

  let sessionSeconds = 0
  if (latestSession) {
    const eventTimes = (project?.activity || [])
      .filter(event => event.session_id === latestSession.id && event.date)
      .map(event => Date.parse(event.date))
      .filter(ms => !Number.isNaN(ms))
    const activitySpanSeconds = eventTimes.length >= 2
      ? Math.max(0, Math.round((Math.max(...eventTimes) - Math.min(...eventTimes)) / 1000))
      : 0
    const accumulated = Number(latestSession.accumulated_seconds) || 0
    sessionSeconds = accumulated > 0 ? accumulated : activitySpanSeconds

    if (sessionState === 'active') {
      const anchorStr = latestSession.resumed_at || latestSession.started_at
      const anchorMs = anchorStr ? Date.parse(anchorStr) : fallbackMountMs
      if (anchorMs && !Number.isNaN(anchorMs)) {
        sessionSeconds += Math.max(0, Math.floor((nowMs - anchorMs) / 1000))
      }
    }
  }

  let level = 'healthy'
  let statusLabel = 'Healthy'
  if (openBlockers > 0) {
    level = 'blocked'
    statusLabel = 'Blocked'
  } else if (failedChecks > 0 || sessionState === 'paused') {
    level = 'attention'
    statusLabel = 'Needs review'
  }

  return {
    level,
    statusLabel,
    openBlockers,
    openBugs,
    failedChecks,
    completionPercent,
    completedTasks,
    totalTasks,
    completedStages,
    totalStages,
    latestSession,
    sessionState,
    sessionSeconds,
    sessionDurationLabel: latestSession ? formatSessionDuration(sessionSeconds) : 'No session',
  }
}
