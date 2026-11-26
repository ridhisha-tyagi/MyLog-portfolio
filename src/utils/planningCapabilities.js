// The project GET response may advertise which PATCH fields it persists.
export function canSavePlanningFields(project, capability) {
  return project?.capabilities?.[capability] === true
}

export function confirmsFields(record, changes) {
  return Boolean(record) && Object.entries(changes).every(([key, value]) =>
    JSON.stringify(record[key]) === JSON.stringify(value))
}
