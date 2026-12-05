// Lilly Assistant: explains MyLog, what the user is currently looking at,
// answers questions from saved project records, and drafts reviewable edit proposals.
// Never executes code, runs tests, or edits files directly.
import { projectTasks, WORK_STATES, taskReadiness, isOverdue } from './workspace.js'
import { taskEvidence } from './continuity.js'
import { pendingReviews } from './reviews.js'

const RUN_ACTION_PATTERN = /\b(run|execute|deploy|push|commit|merge|install|npm|yarn|pnpm|bash|shell|terminal|pytest|vitest|edit file|write file|modify code)\b/i
const QUESTION_PATTERN = /^(what|what's|whats|why|who|when|where|which|how|is|are|do|does|did|can|could|show|list|summarize|explain|describe|tell|status|help)\b|\?$/i
const EDIT_INTENT_PATTERN = /\b(add|create|new task|update|change|edit|mark|set|assign|rename|move|decid\w*|decision|block\w*|stuck|log|record|bug|out of scope|in scope|rule|priority|due|archive)\b/i
const MYLOG_ABOUT_PATTERN = /\b(what\s+is\s+mylog|what'?s\s+mylog|about\s+mylog|how\s+does\s+mylog\s+work|who\s+is\s+mylog\s+for|what\s+does\s+mylog\s+do)\b/i
const CURRENT_VIEW_PATTERN = /\b(what\s+am\s+i\s+looking\s+at|what\s+are\s+we\s+looking\s+at|what\s+is\s+this(\s+(page|screen|tab|view|section|workspace|panel))?|explain\s+(this|the\s+current)\s+(page|screen|tab|view|section)|where\s+am\s+i|what'?s\s+on\s+(my|this)\s+screen)\b/i

function resolveTargetProject(text, currentProject, allProjects = []) {
  if (!allProjects.length) return currentProject
  const lower = text.toLowerCase()
  const matched = allProjects.find(p => {
    const short = p.name.split('·')[0].trim().toLowerCase()
    return (short && lower.includes(short)) || lower.includes(p.name.toLowerCase())
  })
  return matched || currentProject || allProjects[0]
}

export function explainMyLogOverview() {
  return [
    '**MyLog** is a living development-memory and project cockpit built for solo builders and small teams working on a project (especially alongside AI coding tools like Codex or Claude).',
    'Instead of losing decisions, scope boundaries, bugs, and verification status across scattered chats, MyLog keeps everything connected in one place:',
    '• **Overview**: Project health, gaps, overdue work, and claim-vs-test mismatches.',
    '• **Plan**: Milestones, tasks (List, Kanban Board, Focus, Bugs & Triage, and Shipped/Changelog views), assignees, acceptance criteria, comments, and attachments.',
    '• **Knowledge**: Living brief & In/Out-of-Scope guardrails, Architecture Decision Records (ADRs), versioned documents, meeting action items, and ready-to-paste AI exports (`.cursorrules`, `CLAUDE.md`, `AGENTS.md`, `CHANGELOG.md`).',
    '• **Activity**: Read-only commit, session, and verification timeline plus active blockers.',
    '• **Review**: Approval inbox where all proposed edits (from Lilly, Codex, or meetings) wait for your review before changing anything.',
    '• **Utilities**: Simulated GitHub/Codex source connections, interrupted session handoff, and status sharing.',
  ].join('\n')
}

export function describeCurrentScreen(uiContext, project, allProjects = []) {
  const screen = uiContext?.screen || (project ? 'overview' : 'landing')

  if (screen === 'welcome' && !project) {
    const count = allProjects.length
    return [
      'You are looking at the **MyLog Welcome Page** — the front door into your development-memory cockpit.',
      '• It introduces how MyLog connects planning, decisions, verification evidence, human review, and AI session handoffs.',
      `• From here you can launch the recommended **Northstar Launch** guided walkthrough, pick any of the **${count || 3}** available workspaces directly, preview how Codex claims are checked against failing tests, or switch to the full **Workspaces Directory** to create or import your own project.`,
    ].join('\n')
  }

  if (screen === 'landing' || !project) {
    const count = allProjects.length
    const names = allProjects.slice(0, 4).map(p => p.name).join(', ')
    return [
      'You are looking at the **MyLog Workspaces Directory (Landing Page)**.',
      `• It lists ${count || 'your'} workspace${count === 1 ? '' : 's'}${names ? ` (${names}${count > 4 ? ', …' : ''})` : ''}, showing each project's milestone completion, ADR count, and active blockers.`,
      '• The 3 preloaded workspaces (`Northstar Launch`, `Patchwork CLI`, and `RelayDesk`) are mid-project simulations highlighting different MyLog workflows.',
      '• From here you can click **Guided tour** for a step-by-step walkthrough, **Enter Workspace** to jump right in, **Filter** by client/search, **Import JSON**, or **Create project** from a starter template.',
    ].join('\n')
  }

  const tasks = projectTasks(project)
  const openTasks = tasks.filter(t => !t.completed && t.work_status !== 'accepted_done' && !t.archived)
  const blockers = project.blockers || []
  const openBugs = (project.bugs || []).filter(b => b.status !== 'closed')
  const reviews = pendingReviews(project).length

  if (screen === 'plan' && uiContext?.selectedTaskId) {
    const task = tasks.find(t => t.id === uiContext.selectedTaskId)
    if (task) {
      return [
        `You are inspecting the task detail view for **"${task.title}"** inside **${project.name} → Plan**.`,
        `• Current state: **${WORK_STATES[task.work_status] || task.work_status}** · Priority: **${task.priority || 'normal'}** · Verification: **${task.verification_status || 'not_run'}**${task.assignee ? ` · Assignee: **${task.assignee}**` : ''}.`,
        `• This view lets you edit acceptance criteria checks, dependencies, linked ADRs, threaded team comments (${task.comments?.length || 0}), and attachments (${task.attachments?.length || 0}), or move the task between stages.`,
      ].join('\n')
    }
  }

  if (screen === 'overview') {
    return [
      `You are looking at the **Overview** tab of **${project.name}** (${project.phase || 'Active'}).`,
      `• It summarizes your living brief (Problem, Target User, Outcome), completeness checks, and immediate risks: **${openTasks.length}** open task(s), **${blockers.length}** blocker(s), and **${reviews}** pending review(s).`,
      project.simulation_kind && project.tour_steps?.length
        ? '• Right above this tab is the **Guided Simulation** bar tracking the 5 steps designed for this workspace.'
        : '• Use the action cards here to jump directly to failing tests, pending reviews, or open tasks.',
    ].join('\n')
  }

  if (screen === 'plan') {
    return [
      `You are looking at the **Plan** tab of **${project.name}**.`,
      `• Currently tracking **${tasks.length}** task(s) across **${project.stages?.length || 0}** stage(s) and **${openBugs.length}** open bug(s).`,
      '• You can switch between **List**, **Board** (drag-and-drop Kanban), **Focus** (blocked & in-progress work), **Bugs & Triage** (promote bugs directly to roadmap tasks), and **Shipped / Changelog**, plus filter by assignee/tag/priority or manage your team roster.',
    ].join('\n')
  }

  if (screen === 'knowledge') {
    const sub = uiContext?.knowledgeSubTab || 'definition'
    const subDescriptions = {
      definition: `the **Definition & Scope** section of **${project.name} → Knowledge** — showing Problem, Target User, Outcome, In-Scope items (${project.inScope?.length || 0}), Out-of-Scope non-goals (${project.outOfScope?.length || 0}), and non-negotiable Rules (${project.rules?.length || 0}).`,
      decisions: `the **Architecture Decisions (ADRs)** section of **${project.name} → Knowledge** — tracking ${project.decisions?.length || 0} recorded architectural choice(s), reasoning, statuses, and revision history.`,
      documents: `the **Documents** section of **${project.name} → Knowledge** — showing versioned project briefs and technical documents (${project.documents?.length || 0}) with reviewable revisions.`,
      meetings: `the **Meetings & Reminders** section of **${project.name} → Knowledge** — capturing meeting notes (${project.notes?.length || 0}) and extracted action items before they enter the roadmap.`,
      exports: `the **AI Exports & Handoff** section of **${project.name} → Knowledge** — where you can copy or download ready-to-paste context files (\`.cursorrules\`, \`CLAUDE.md\`, \`AGENTS.md\`, \`CHANGELOG.md\`) tailored to ${project.name}.`,
    }
    return [
      `You are looking at ${subDescriptions[sub] || subDescriptions.definition}`,
      '• Use the sub-tabs at the top of Knowledge to switch between Definition & scope, Decisions, Documents, Meetings & reminders, and AI exports.',
    ].join('\n')
  }

  if (screen === 'activity' || screen === 'monitor') {
    return [
      `You are looking at the **Activity** tab of **${project.name}**.`,
      `• It shows the read-only timeline (${project.activity?.length || 0} recorded commit, agent, and test events), claim-vs-test conflict checks, and **${blockers.length}** active blocker(s).`,
      '• This helps catch cases where an AI coding tool claims a task is done while a test on that commit is still failing.',
    ].join('\n')
  }

  if (screen === 'review') {
    return [
      `You are looking at the **Review** inbox of **${project.name}**.`,
      `• There ${reviews === 1 ? 'is' : 'are'} currently **${reviews}** pending item(s) waiting for human approval (drafted from Lilly, Codex sessions, meeting actions, or document edits).`,
      '• Nothing changes your saved project plan or decisions until you explicitly select and approve it here.',
    ].join('\n')
  }

  if (screen === 'utilities') {
    return [
      `You are looking at the **Utilities** tab of **${project.name}**.`,
      '• Here you can manage simulated GitHub & Codex read-only connections, simulate interrupted session pause/resume handoffs, toggle capture preferences, and generate a read-only stakeholder status snapshot.',
    ].join('\n')
  }

  return answerProjectQuestion('status', project, allProjects)
}

export function answerProjectQuestion(rawText, project, allProjects = [], uiContext = null) {
  const text = rawText.trim()
  const lower = text.toLowerCase()

  if (MYLOG_ABOUT_PATTERN.test(lower)) {
    return explainMyLogOverview()
  }

  if (CURRENT_VIEW_PATTERN.test(lower)) {
    return describeCurrentScreen(uiContext, project, allProjects)
  }

  const target = resolveTargetProject(text, project, allProjects)

  if (!target) {
    if (!allProjects.length) return 'No projects are loaded yet. Create or import a workspace first, then ask me about it.'
    return `You currently have ${allProjects.length} workspaces: ${allProjects.map(p => `${p.name} (${p.phase || 'Active'})`).join(', ')}. Open one or name it in your question and I can answer from its records.`
  }

  const tasks = projectTasks(target)
  const openTasks = tasks.filter(t => t.work_status !== 'accepted_done' && !t.completed && !t.archived)
  const doneTasks = tasks.filter(t => t.work_status === 'accepted_done' || t.completed)
  const blockers = target.blockers || []
  const bugs = (target.bugs || []).filter(b => b.status !== 'closed')
  const decisions = target.decisions || []
  const conflicts = tasks.flatMap(t => taskEvidence(target, t.id).conflicts.map(c => `${t.title}: ${c}`))

  if (/\b(block\w*|stuck|issue|problem|impediment|bug|fail\w*|test|evidence|conflict)\b/i.test(lower)) {
    const parts = [`In **${target.name}**:`]
    parts.push(blockers.length
      ? `• Blockers (${blockers.length}): ${blockers.map(b => b.description).join('; ')}`
      : '• No active blockers recorded.')
    parts.push(bugs.length
      ? `• Open bugs (${bugs.length}): ${bugs.map(b => `${b.title} (${b.severity})`).join('; ')}`
      : '• No open bugs.')
    parts.push(conflicts.length
      ? `• Verification conflicts (${conflicts.length}): ${conflicts.join('; ')}`
      : '• No claim-vs-test conflicts at the current commit.')
    return parts.join('\n')
  }

  if (/\b(next|work on|ready|priority|overdue|todo)\b/i.test(lower)) {
    const ready = openTasks.filter(t => taskReadiness(t, tasks).length === 0)
    const overdue = openTasks.filter(isOverdue)
    const inFlight = openTasks.filter(t => ['in_progress', 'blocked', 'reported_done'].includes(t.work_status))
    const lines = [`For **${target.name}**:`]
    if (inFlight.length) lines.push(`• Currently in flight: ${inFlight.map(t => `${t.title} [${WORK_STATES[t.work_status]}]`).join('; ')}`)
    if (overdue.length) lines.push(`• Overdue: ${overdue.map(t => `${t.title} (${t.due_date})`).join('; ')}`)
    if (ready.length) lines.push(`• Ready to pick up: ${ready.map(t => t.title).join('; ')}`)
    else if (openTasks.length) lines.push(`• Next open task (has readiness notes): ${openTasks[0].title}`)
    else lines.push('• All tasks are currently accepted complete!')
    return lines.join('\n')
  }

  if (/\b(decid\w*|decision|adr|why|scope|rule|question)\b/i.test(lower)) {
    const lines = [`Knowledge & decisions in **${target.name}**:`]
    lines.push(decisions.length
      ? `• Decisions (${decisions.length}): ${decisions.map(d => `${d.title} [${d.status}] — ${d.decision}`).join('; ')}`
      : '• No ADRs recorded yet.')
    if (target.outOfScope?.length) lines.push(`• Out of scope: ${target.outOfScope.join('; ')}`)
    if (target.rules?.length) lines.push(`• Rules: ${target.rules.join('; ')}`)
    if (target.open_questions?.length) lines.push(`• Open questions: ${target.open_questions.join('; ')}`)
    return lines.join('\n')
  }

  if (/\b(team|who|member|assign\w*|owner)\b/i.test(lower)) {
    const members = target.members || [{ name: 'You (Owner)', role: 'Builder' }]
    const assigned = openTasks.map(t => `${t.title} → ${t.assignee || 'Unassigned'}`)
    return `Team for **${target.name}**: ${members.map(m => `${m.name} (${m.role})`).join(', ')}.\nOpen task ownership: ${assigned.join('; ') || 'No open tasks.'}`
  }

  const reviews = pendingReviews(target).length
  const latestSession = target.sessions?.at(-1)
  return [
    `**${target.name}** (${target.phase || 'Active'})`,
    `• Progress: ${doneTasks.length}/${tasks.length} task(s) accepted · ${openTasks.length} open`,
    `• Active attention: ${blockers.length} blocker(s) · ${bugs.length} open bug(s) · ${reviews} pending review(s)`,
    latestSession ? `• Last session: "${latestSession.objective}" — Remaining: ${latestSession.remaining_work || 'None recorded'}` : '• No coding sessions recorded yet.',
    'Ask me what MyLog is, what you are looking at right now, or ask me to draft a task, decision, or blocker edit.',
  ].join('\n')
}

export function draftProjectEditProposal(rawText, project) {
  const text = rawText.trim()
  const lower = text.toLowerCase()
  const tasks = projectTasks(project)
  const members = project.members || []
  const items = []

  const matchedTask = tasks.find(task => {
    const words = task.title.toLowerCase().split(/\W+/).filter(w => w.length >= 4)
    const hits = words.filter(word => lower.includes(word))
    return hits.length >= 2 || (words.length <= 3 && hits.length >= 1)
  })

  const matchedMember = members.find(m => lower.includes(m.name.split(' ')[0].toLowerCase()))

  if (/\b(out of scope|non-goal|exclude)\b/i.test(lower)) {
    const cleaned = text.replace(/^(add|mark|put|set)\s+/i, '').replace(/\s*(to|as|in)\s+out of scope.*$/i, '').trim()
    items.push({
      id: `item-${crypto.randomUUID()}`,
      kind: 'scope_add',
      field: 'outOfScope',
      value: cleaned || text,
    })
  } else if (/\b(in scope)\b/i.test(lower)) {
    const cleaned = text.replace(/^(add|mark|put|set)\s+/i, '').replace(/\s*(to|as)\s+in scope.*$/i, '').trim()
    items.push({
      id: `item-${crypto.randomUUID()}`,
      kind: 'scope_add',
      field: 'inScope',
      value: cleaned || text,
    })
  }

  if (/\b(decid\w*|decision|adr|standardiz\w*|chose|choose|limit|enforce|always|never)\b/i.test(text)) {
    const clean = text.replace(/^(please\s+)?(decided to|decision:|log decision:?|record decision:?|we decided to)\s*/i, '').trim()
    items.push({
      id: `item-${crypto.randomUUID()}`,
      kind: 'decision',
      title: clean.length > 64 ? `${clean.slice(0, 61)}…` : clean,
      decision: clean,
      reasoning: 'Drafted with Lilly; review rationale before enforcing.',
      status: 'active',
    })
  }

  if (/\b(block\w*|stuck|waiting on|waiting for|impediment|broken|cannot|can't)\b/i.test(text) && !/\b(unblock)\b/i.test(lower)) {
    items.push({
      id: `item-${crypto.randomUUID()}`,
      kind: 'blocker',
      description: text.replace(/^(log|add|flag|record)\s+(a\s+)?blocker:?\s*/i, '').trim(),
      resolution_needed: 'Confirm root cause and next step to clear.',
    })
  }

  if (matchedTask && /\b(done|finish\w*|complet\w*|in progress|start\w*|block\w*|assign|priority|high|low|archive)\b/i.test(lower)) {
    const nextStatus = /\b(done|finish\w*|complet\w*)\b/i.test(lower)
      ? 'reported_done'
      : /\b(in progress|start\w*)\b/i.test(lower)
        ? 'in_progress'
        : /\b(block\w*)\b/i.test(lower)
          ? 'blocked'
          : undefined
    if (nextStatus) {
      items.push({
        id: `item-${crypto.randomUUID()}`,
        kind: 'task_status',
        task_id: matchedTask.id,
        task_title: matchedTask.title,
        work_status: nextStatus,
        note: 'Work status proposal only; verification evidence stays separate.',
      })
    }
    if (matchedMember || /\b(high|low|normal)\s+priority\b/i.test(lower) || /\barchive\b/i.test(lower)) {
      const priorityMatch = /\b(high|low|normal)\b/i.exec(lower)
      items.push({
        id: `item-${crypto.randomUUID()}`,
        kind: 'task_edit',
        task_id: matchedTask.id,
        task_title: matchedTask.title,
        ...(matchedMember ? { assignee: matchedMember.name } : {}),
        ...(priorityMatch ? { priority: priorityMatch[1].toLowerCase() } : {}),
        ...(/\barchive\b/i.test(lower) ? { archived: true } : {}),
      })
    }
  } else if (!items.length || /\b(add task|new task|create task|need to|todo|rename|edit)\b/i.test(lower)) {
    const cleanedTitle = text.replace(/^(please\s+)?(add|create|make|log)\s+(a\s+)?(new\s+)?task:?\s*/i, '').trim()
    items.push({
      id: `item-${crypto.randomUUID()}`,
      kind: 'new_task',
      title: cleanedTitle.length > 80 ? `${cleanedTitle.slice(0, 77)}…` : cleanedTitle,
      description: text,
      ...(matchedMember ? { assignee: matchedMember.name } : {}),
    })
  }

  return {
    id: `sample-${crypto.randomUUID()}`,
    status: 'pending',
    source: 'sample_lilly',
    source_text: text,
    summary: `Lilly drafted ${items.length} reviewable edit(s) for ${project.name}`,
    created_at: new Date().toISOString().slice(0, 19) + 'Z',
    items,
  }
}

export function processLillyMessage(rawText, project, allProjects = [], uiContext = null) {
  const text = rawText.trim()
  const lower = text.toLowerCase()

  if (RUN_ACTION_PATTERN.test(lower) && !/\b(log|record|add task|report|draft|summary)\b/i.test(lower)) {
    return {
      mode: 'refusal',
      reply: 'I am your project assistant for questions and workspace edits only—I do not run code, execute tests, push commits, or touch repository files. If you already ran something and want to record the outcome or propose a task/blocker change, tell me what happened and I will draft it for Review.',
      proposal: null,
    }
  }

  if (MYLOG_ABOUT_PATTERN.test(lower) || CURRENT_VIEW_PATTERN.test(lower)) {
    return {
      mode: 'answer',
      reply: answerProjectQuestion(text, project, allProjects, uiContext),
      proposal: null,
    }
  }

  const looksLikeQuestion = QUESTION_PATTERN.test(lower) && !/\b(add|create|update|change|edit|mark|set|assign|rename|log|record|draft)\b/i.test(lower)
  if (looksLikeQuestion || (!EDIT_INTENT_PATTERN.test(lower) && text.endsWith('?'))) {
    return {
      mode: 'answer',
      reply: answerProjectQuestion(text, project, allProjects, uiContext),
      proposal: null,
    }
  }

  if (!project) {
    return {
      mode: 'answer',
      reply: 'Open a workspace (or name which project you want to change) so I can draft a reviewable edit for that project. You can also ask "What is MyLog?" or "What am I looking at?" anytime.',
      proposal: null,
    }
  }

  const proposal = draftProjectEditProposal(text, project)
  const itemSummary = proposal.items.map(item => {
    if (item.kind === 'decision') return `Decision: "${item.title}"`
    if (item.kind === 'blocker') return `Blocker: "${item.description}"`
    if (item.kind === 'open_question') return `Open question: "${item.question}"`
    if (item.kind === 'task_status') return `Task status: "${item.task_title}" → ${WORK_STATES[item.work_status] || item.work_status}`
    if (item.kind === 'task_edit') return `Task edit: "${item.task_title}"`
    if (item.kind === 'scope_add') return `Scope (${item.field}): "${item.value}"`
    return `New task: "${item.title}"`
  }).join('; ')

  return {
    mode: 'proposal',
    reply: `I drafted a reviewable change for **${project.name}** (${itemSummary}). Nothing was applied yet and I did not run anything—open **Review** to approve, adjust, or discard it.`,
    proposal,
  }
}
