import { useEffect, useState } from 'react'
import MeetingNotes from './MeetingNotes'

export default function ProjectMeetings({ project, request, onProjectSaved, onOpenTask, sourceNoteId }) {
  const [records, setRecords] = useState(null)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  const projectPath = `/api/projects/${encodeURIComponent(project.id)}`
  const path = `${projectPath}/meetings`

  async function read(url, options) {
    const response = await request(url, options)
    const result = await response.json().catch(() => null)
    if (!response.ok || !result) throw new Error(result?.error || 'Could not load or save meeting records.')
    return result
  }

  useEffect(() => {
    const controller = new AbortController()
    setError('')
    read(path, { signal: controller.signal }).then(result => {
      if (!controller.signal.aborted) setRecords(result)
    }).catch(err => {
      if (!controller.signal.aborted) setError(err.message)
    })
    return () => controller.abort()
  }, [path, request, attempt])

  async function change(suffix, method, body) {
    await read(path + suffix, { method, body: JSON.stringify(body), headers: { 'Content-Type': 'application/json' } })
    setRecords(await read(path))
    if (suffix.endsWith('/approve')) onProjectSaved(await read(projectPath))
  }

  if (!records) return <section className="prototype-panel">
    <h3>Meeting notes</h3>
    {error ? <><p role="alert">{error}</p><button type="button" className="btn btn-secondary"
      onClick={() => setAttempt(value => value + 1)}>Retry meeting notes</button></> : <p role="status">Loading meeting notes…</p>}
  </section>
  return <MeetingNotes project={{ ...project, ...records }} onChange={change} onOpenTask={onOpenTask} sourceNoteId={sourceNoteId} />
}
