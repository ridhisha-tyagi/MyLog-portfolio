export const SOURCE_LABELS = { developer: 'Developer record', agent: 'Agent report', git: 'Git event', test: 'Test result' }
export function taskEvidence(project, taskId) {
  const events = (project.activity || []).filter(event => event.task_id === taskId)
  const tests = events.filter(event => event.kind === 'test_result')
  const current = tests.filter(event => event.commit === project.repository?.head)
  const stale = tests.filter(event => event.commit !== project.repository?.head)
  const claims = events.filter(event => event.kind === 'completion_claim')
  const conflicts = []
  if (claims.some(claim => current.some(test => test.result === 'failed' && test.commit === claim.commit))) conflicts.push('Completion was reported, but a test failed at the same current commit. Review the failure before accepting completion.')
  if (current.some(test => test.result === 'failed') && current.some(test => test.result === 'passed')) conflicts.push('Current-commit test results disagree or cover different checks. Inspect their scope; neither result is discarded.')
  return { events, current, stale, claims, conflicts, label: !current.length ? 'No current-commit test evidence' : current.some(test => test.result === 'failed') ? 'Failure recorded at current commit' : 'Passing sample result · review coverage' }
}

export function recentActivity(project, taskId) {
  return (project.activity || []).filter(event => !taskId || event.task_id === taskId).slice().sort((a, b) => b.date.localeCompare(a.date))
}

export function sessionSummary(session, project) {
  const evidence = taskEvidence(project, session.task_id)
  return `Source: ${SOURCE_LABELS[session.source]}${session.edited_by ? ' · subsequently edited by developer' : ''}\nObjective: ${session.objective}\nReported work: ${session.reported_work || 'Not recorded.'}\nDiscoveries: ${session.discoveries || 'None recorded.'}\nBlockers: ${session.blockers || 'None recorded.'}\nRemaining work: ${session.remaining_work || 'Not recorded; review the task before resuming.'}\nVerification: ${evidence.label}\n${evidence.conflicts.join('\n')}\nThis is a structured record summary, not an AI-generated or verified account.`
}
