import { projectTasks } from './workspace.js'
import { pendingReviews } from './reviews.js'
import { documentFreshness } from './documents.js'

export function contextWorkProgress(project) {
  const tasks = projectTasks(project || {})
  const signals = project?.tour_signals || []
  const addedContext = Boolean(
    signals.includes('added_context') ||
    tasks.some(t => t.id === 'prod-task-assign' && ((t.comments?.length || 0) > 2 || (t.attachments?.length || 0) > 1)) ||
    tasks.some(t => Boolean(t.bug_id) && ((t.comments?.length || 0) > 0 || (t.attachments?.length || 0) > 0 || (t.criteria_checks || []).some(c => c !== 'unverified'))) ||
    project?.activity?.some(e => e.summary?.includes('Comment added') || e.summary?.includes('Attachment added')),
  )
  const movedWork = Boolean(
    tasks.some(t =>
      (t.id === 'prod-task-assign' && t.work_status !== 'in_progress') ||
      (t.id === 'prod-task-keys' && t.work_status !== 'planned') ||
      (Boolean(t.bug_id) && t.work_status !== 'planned'),
    ),
  )
  return { addedContext, movedWork, done: addedContext && movedWork }
}

export function isStepAutoSatisfied(project, step) {
  if (!project || !step) return false
  const tasks = projectTasks(project)
  const signals = project.tour_signals || []

  switch (step.id) {
    // Marketing website (sim-website) + shared handoff
    case 'blocker':
      return Boolean(
        signals.includes('inspected_blocker') ||
        (project.blockers?.length || 0) === 0 ||
        project.story_fixed,
      )
    case 'compare':
      return Boolean(
        signals.includes('compared_claim') ||
        project.story_fixed,
      )
    case 'fix':
      return Boolean(
        project.story_fixed ||
        project.activity?.some(e => e.kind === 'test_result' && e.result === 'passed' && e.date > '2026-11-02T10:00:00'),
      )
    case 'review':
      return Boolean(
        project.actions?.some(a => a.status !== 'pending') ||
        project.update_proposals?.some(p => p.status !== 'pending') ||
        project.document_proposals?.some(p => p.status !== 'pending') ||
        project.decisions?.some(d => d.id === 'web-dec-edge' && d.status !== 'candidate') ||
        tasks.some(t => ['web-task-waitlist', 'prod-task-assign'].includes(t.id) && t.work_status === 'accepted_done') ||
        tasks.some(t => Boolean(t.bug_id) && t.work_status === 'accepted_done'),
      )
    case 'handoff':
      return Boolean(
        signals.includes('exported_handoff') ||
        project.sharing?.publications?.length ||
        project.documents?.some(d => d.revisions?.length > 1),
      )

    // Developer tool (sim-tool)
    case 'adrs':
      return Boolean(
        signals.includes('inspected_adr') ||
        project.decisions?.length > 2 ||
        Object.values(project.decision_versions || {}).some(v => v.length > 1) ||
        project.decisions?.some(d => d.status === 'superseded'),
      )
    case 'criteria':
      return Boolean(
        signals.includes('checked_criteria') ||
        tasks.some(t => t.id === 'tool-task-scan' && (t.revision > 1 || (t.criteria_checks && t.criteria_checks[1] !== 'failing'))),
      )
    case 'resume':
      return Boolean(
        project.sessions?.some(s => s.id === 'tool-sess-1' && s.status === 'active') ||
        (project.sessions?.length || 0) > 1,
      )
    case 'evidence':
      return Boolean(
        project.story_fixed ||
        project.activity?.some(e => e.kind === 'test_result' && e.result === 'passed' && e.date > '2026-11-02T10:00:00'),
      )
    case 'memory':
      return Boolean(
        project.documents?.some(d => d.revisions?.length > 1) ||
        project.activity?.some(e => e.summary?.includes('brief updated') || e.summary?.includes('scope or constraints updated')) ||
        project.decisions?.length > 2 ||
        Object.values(project.decision_versions || {}).some(v => v.length > 1) ||
        signals.includes('exported_handoff') ||
        project.sharing?.publications?.length,
      )

    // SaaS product (sim-product)
    case 'inspect_bug':
      return Boolean(
        signals.includes('inspected_bugs') ||
        project.bugs?.some(b => b.id === 'prod-bug-scroll' && Boolean(b.task_id)) ||
        (project.bugs?.length || 0) > 2,
      )
    case 'promote':
      return Boolean(
        project.bugs?.some(b => b.id === 'prod-bug-scroll' && Boolean(b.task_id)) ||
        tasks.some(t => Boolean(t.bug_id)),
      )
    case 'context_work':
      return contextWorkProgress(project).done

    default:
      return false
  }
}

export function getStepProgress(project, step) {
  const completed = isStepAutoSatisfied(project, step)
  const skipped = !completed && Boolean((project?.tour_skipped || []).includes(step?.id))
  return {
    completed,
    skipped,
    resolved: completed || skipped,
    done: completed,
    autoDone: completed,
    skippedManual: skipped,
  }
}

export function buildOutcomeSummary(project) {
  const tasks = projectTasks(project || {})
  const changed = []
  const unresolved = []
  const nextNeeds = []

  if (project.story_fixed) {
    changed.push(`Fix commit (${project.repository?.head || 'latest'}) and passing check recorded; prior failing evidence kept as stale history.`)
  }
  const resumedTool = project.sessions?.find(s => s.id === 'tool-sess-1' && s.status === 'active')
  if (resumedTool) {
    changed.push(`Resumed coding session "${resumedTool.objective}" with preserved discoveries and next steps.`)
  }
  const promotedBugs = (project.bugs || []).filter(b => b.task_id && tasks.some(t => t.id === b.task_id && t.bug_id === b.id))
  if (promotedBugs.length) {
    changed.push(`Promoted ${promotedBugs.length} bug(s) into tracked roadmap tasks (${promotedBugs.map(b => b.title).join(', ')}).`)
  }
  const movedTasks = tasks.filter(t =>
    (t.id === 'prod-task-assign' && t.work_status !== 'in_progress') ||
    (t.id === 'prod-task-keys' && t.work_status !== 'planned') ||
    (Boolean(t.bug_id) && t.work_status !== 'planned') ||
    (t.id === 'web-task-waitlist' && t.work_status === 'accepted_done') ||
    (t.id === 'tool-task-scan' && t.work_status === 'accepted_done'),
  )
  if (movedTasks.length) {
    changed.push(`Updated work status on: ${movedTasks.map(t => t.title).join(', ')}.`)
  }
  const reviewedActions = (project.actions || []).filter(a => a.status !== 'pending')
  const reviewedProposals = (project.update_proposals || []).filter(p => p.status !== 'pending')
  const reviewedDocs = (project.document_proposals || []).filter(p => p.status !== 'pending')
  if (reviewedActions.length || reviewedProposals.length || reviewedDocs.length) {
    changed.push(`Reviewed ${reviewedActions.length + reviewedProposals.length + reviewedDocs.length} proposal/action item(s).`)
  }
  const updatedDocs = (project.documents || []).filter(d => (d.revisions?.length || 0) > 1)
  if (updatedDocs.length) {
    changed.push(`Updated approved memory document(s): ${updatedDocs.map(d => d.title).join(', ')}.`)
  }
  if ((project.tour_signals || []).includes('exported_handoff')) {
    changed.push('Exported project or task Markdown context for the next coding session.')
  }

  if ((project.blockers?.length || 0) > 0) {
    unresolved.push(`${project.blockers.length} active blocker(s): ${project.blockers.map(b => b.description).join('; ')}`)
  }
  const unacceptedClaims = tasks.filter(t => t.work_status === 'reported_done')
  if (unacceptedClaims.length) {
    unresolved.push(`${unacceptedClaims.length} task(s) marked "Reported complete" still awaiting separate owner acceptance (${unacceptedClaims.map(t => t.title).join(', ')}).`)
  }
  const openBugs = (project.bugs || []).filter(b => b.status !== 'closed')
  if (openBugs.length) {
    unresolved.push(`${openBugs.length} open/fix-reported bug(s) remain until owner-verified closed.`)
  }
  const reviews = pendingReviews(project)
  if (reviews.length) {
    unresolved.push(`${reviews.length} pending item(s) remain in Review Inbox.`)
  }
  const staleDocs = (project.documents || []).filter(d => documentFreshness(project, d).startsWith('Review needed'))
  if (staleDocs.length) {
    unresolved.push(`${staleDocs.length} memory document(s) flagged stale after workspace changes.`)
  }
  if ((project.open_questions?.length || 0) > 0) {
    unresolved.push(`${project.open_questions.length} open question(s): ${project.open_questions[0]}`)
  }

  if (unacceptedClaims.length || project.story_fixed) {
    const needsOwnerAccept = tasks.find(t => ['web-task-waitlist', 'tool-task-scan'].includes(t.id) && t.work_status !== 'accepted_done')
    if (needsOwnerAccept) {
      nextNeeds.push(`Confirm criteria & mark "${needsOwnerAccept.title}" Accepted complete once you verify the fix.`)
    }
  }
  const latestSession = project.sessions?.at(-1)
  if (latestSession?.remaining_work) {
    nextNeeds.push(`Next session task: ${latestSession.remaining_work}`)
  }
  if (!(project.tour_signals || []).includes('exported_handoff')) {
    nextNeeds.push('Export .cursorrules, AGENTS.md, or Task Markdown handoff so your next coding tool starts with current constraints and open questions.')
  } else {
    nextNeeds.push('Paste your exported Markdown handoff + current open questions into the next coding conversation.')
  }

  return { changed, unresolved, nextNeeds }
}
