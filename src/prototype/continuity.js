// Explicit walkthrough records, never observations from a connected repository.
export function createContinuityFixture() {
  const task_id = 'sample-task-import'
  const session_id = 'sample-session-preview'
  return {
    repository: { id: 'sample-repo-pocket', name: 'Pocket Ledger · simulated repository', branch: 'sample/csv-preview', head: 'sample-b72f9c1' },
    sessions: [{ id: session_id, task_id, source: 'agent', agent: 'Sample coding agent', objective: 'Implement CSV preview and invalid-row messages.', reported_work: 'CSV preview is complete.', discoveries: 'The date parser needs an explicit accepted format.', blockers: 'Invalid-row messages are still missing row numbers.', remaining_work: 'Fix row-number reporting, agree date formats, and rerun validation at the current commit.', date: '2026-11-02', revision: 0 }],
    activity: [
      { id: 'sample-event-pass', task_id, session_id, source: 'test', kind: 'test_result', result: 'passed', commit: 'sample-a61d8b0', summary: 'CSV validation: 8 checks passed on an earlier commit.', date: '2026-11-02T09:00:00Z', simulated: true },
      { id: 'sample-event-commit', task_id, session_id, source: 'git', kind: 'commit', commit: 'sample-b72f9c1', files: ['src/import/preview.js', 'tests/import-validation.test.js'], summary: 'Add CSV preview validation.', date: '2026-11-02T09:30:00Z', simulated: true },
      { id: 'sample-event-claim', task_id, session_id, source: 'agent', kind: 'completion_claim', commit: 'sample-b72f9c1', summary: 'Agent reports CSV preview complete.', date: '2026-11-02T09:35:00Z', simulated: true },
      { id: 'sample-event-failure', task_id, session_id, source: 'test', kind: 'test_result', result: 'failed', commit: 'sample-b72f9c1', summary: 'Invalid-row check failed: expected row number 4, received no row number.', date: '2026-11-02T09:40:00Z', simulated: true },
    ],
  }
}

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
