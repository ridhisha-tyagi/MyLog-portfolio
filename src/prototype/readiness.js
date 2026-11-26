export function createsDependencyCycle(tasks, id, dependencies) {
  const graph = new Map(tasks.map(task => [task.id, task.id === id ? dependencies : task.dependencies || []]))
  const walk = (node, seen) => node === id || (!seen.has(node) && (seen.add(node), (graph.get(node) || []).some(next => walk(next, seen))))
  return dependencies.some(dependency => walk(dependency, new Set()))
}

export function completenessGuidance(project) {
  const tasks = project.stages.flatMap(stage => stage.milestones.flatMap(milestone => milestone.tasks))
  return [
    { id: 'sample-check-0', target: 'knowledge', issues: [...(!project.problem?.trim() ? ['Problem is not defined.'] : []), ...(!project.outcome?.trim() ? ['Desired outcome is not defined.'] : []), ...(!project.inScope.length ? ['No scope recorded.'] : []), ...(project.open_questions || []).map(question => `Open question: ${question}`)] },
    { id: 'sample-check-1', target: 'plan', issues: tasks.length ? tasks.flatMap(task => [...(!task.acceptance_criteria?.length ? [`Missing criteria: ${task.title}`] : []), ...(task.dependencies || []).filter(id => tasks.find(item => item.id === id)?.work_status !== 'accepted_done').map(id => `Unaccepted or missing dependency for ${task.title}: ${tasks.find(item => item.id === id)?.title || id}`)]) : ['No tasks recorded.'] },
    { id: 'sample-check-2', target: 'activity', issues: [...project.bugs.filter(bug => bug.status !== 'closed').map(bug => `Unresolved bug: ${bug.title}`), ...tasks.filter(task => project.activity.some(event => event.task_id === task.id && event.kind === 'test_result' && event.commit === project.repository.head && event.result === 'failed')).map(task => `Current-commit test failure: ${task.title}`), ...tasks.filter(task => !project.activity.some(event => event.task_id === task.id && event.kind === 'test_result' && event.commit === project.repository.head && event.result === 'passed')).map(task => `No passing evidence at current sample commit: ${task.title}`)] },
    { id: 'sample-check-3', target: 'utilities', issues: [...(!project.recovery_checkpoint ? ['No recovery checkpoint saved.'] : []), 'Review the exact recipient projection before sharing; internal notes and logs remain private by default.'] },
  ]
}
