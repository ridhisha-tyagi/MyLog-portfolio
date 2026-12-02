import UnsavedChangesDialog from './components/UnsavedChangesDialog'
import { useState, useEffect, useRef, useCallback } from 'react'
import { collectUnsavedDiscards } from './utils/draftGuard'
import ProjectOverview from './components/ProjectOverview'
import DocumentReview from './components/DocumentReview'
import StatusSharing from './components/StatusSharing'
import PrototypeCompletion, { SampleProjectCreator } from './components/PrototypeCompletion'
import ArtifactsTab, { TaskContext } from './components/ArtifactsTab'
import ReviewInbox from './components/ReviewInbox'
import WorkspaceReview from './components/WorkspaceReview'
import WorkspaceProposals from './components/WorkspaceProposals'
import { selectedProposal } from './utils/proposalReview'
import { canSavePlanningFields, confirmsFields } from './utils/planningCapabilities'
import LandingPage from './components/LandingPage'
import Sidebar from './components/Sidebar'
import TopNav from './components/TopNav'
import LivingSpecTab from './components/LivingSpecTab'
import ProjectMeetings from './components/ProjectMeetings'
import ProjectDocuments from './components/ProjectDocuments'
import ProjectFollowup from './components/ProjectFollowup'
import ProjectStatusSharing from './components/ProjectStatusSharing'
import RoadmapTab from './components/RoadmapTab'
import DecisionLedgerTab from './components/DecisionLedgerTab'
import MonitorTab from './components/MonitorTab'
import QuickLogModal from './components/QuickLogModal'
import LillyPetAssistant from './components/LillyPetAssistant'
import MeetingNotes from './components/MeetingNotes'
import SearchPaletteModal from './components/SearchPaletteModal'
import { SAMPLE_PROJECT_ID, routeWorkspaceRequest } from './prototype/workspace'
import { portfolioStore } from './portfolio/store.js'
import { portfolioFetch } from './portfolio/network.js'

export default function App({ ownerEmail, onSignOut, signingOut, onSessionExpired } = {}) {
  const [projects, setProjects] = useState([])
  const [selectedProjectId, setSelectedProjectId] = useState(() => {
    const query = new URLSearchParams(typeof window === 'undefined' ? '' : window.location.search)
    return query.get('github') === 'review' ? query.get('mylog_project') : null
  })
  const [currentProject, setCurrentProject] = useState(null)
  const [projectNameInput, setProjectNameInput] = useState('')
  const [projectDescInput, setProjectDescInput] = useState('')
  const [isLoadingProject, setIsLoadingProject] = useState(false)
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false)
  const [theme, setTheme] = useState('sakura-light')
  const [activeTab, setActiveTab] = useState(() =>
    new URLSearchParams(typeof window === 'undefined' ? '' : window.location.search).get('github') === 'review' ? 'activity' : 'overview')
  const [knowledgeSubTab, setKnowledgeSubTab] = useState('definition')
  const [sourceNoteId, setSourceNoteId] = useState(null)
  const [pendingNavigation, setPendingNavigation] = useState(null)
  const [focusSection, setFocusSection] = useState(null)
  function guardNavigation(action) {
    const discards = collectUnsavedDiscards()
    if (discards.length) setPendingNavigation({ action, discards })
    else action()
  }
  function navigateKnowledge(tab, noteId) {
    guardNavigation(() => {
      const target = { spec: 'knowledge', decisions: 'knowledge', monitor: 'activity' }[tab] || tab
      if (tab === 'decisions' || noteId === 'knowledge-decisions' || noteId?.startsWith('decision-')) {
        setKnowledgeSubTab('decisions')
      } else if (noteId === 'sample-documents') {
        setKnowledgeSubTab('documents')
      } else if (noteId === 'project-context-exports') {
        setKnowledgeSubTab('exports')
      } else if ((tab === 'spec' && noteId) || noteId?.startsWith('meeting-') || noteId === 'sample-meetings') {
        setKnowledgeSubTab('meetings')
      } else if (tab === 'knowledge' || tab === 'spec') {
        setKnowledgeSubTab('definition')
      }
      setSourceNoteId(tab === 'spec' || noteId?.startsWith('meeting-') ? (noteId?.replace(/^meeting-/, '') || null) : null)
      setFocusSection(noteId || (tab === 'decisions' ? 'knowledge-decisions' : null))
      setActiveTab(target)
    })
  }
  useEffect(() => {
    if (!focusSection) return
    const timer = setTimeout(() => document.getElementById(focusSection)?.scrollIntoView({ block: 'start' }), 20)
    return () => clearTimeout(timer)
  }, [activeTab, knowledgeSubTab, focusSection])

  const sampleWorkspace = useRef(null)
  sampleWorkspace.current = portfolioStore.workspace(selectedProjectId) || portfolioStore.workspace(SAMPLE_PROJECT_ID)
  const isSample = Boolean(selectedProjectId)
  const [projectsLoading, setProjectsLoading] = useState(true)
  const [projectsError, setProjectsError] = useState(null)
  const [projectError, setProjectError] = useState(null)
  const [projectLoadAttempt, setProjectLoadAttempt] = useState(0)
  const [showSampleReset, setShowSampleReset] = useState(false)
  const [selectedSampleTaskId, setSelectedSampleTaskId] = useState(null)
  const [sampleNotice, setSampleNotice] = useState('')
  const request = useCallback((url, options) => {
    return routeWorkspaceRequest(sampleWorkspace.current, selectedProjectId, async (path, requestOptions) => {
      const response = await portfolioFetch(path, requestOptions)
      if (response.status === 401) onSessionExpired?.()
      return response
    }, url, options)
  }, [selectedProjectId, onSessionExpired])

  // Modals & Drawers
  const [showQuickLogModal, setShowQuickLogModal] = useState(false)
  const [quickLogInitialTab, setQuickLogInitialTab] = useState('ai')
  const [showDownloadModal, setShowDownloadModal] = useState(false)
  const [showSearchModal, setShowSearchModal] = useState(false)
  const [confirmDialog, setConfirmDialog] = useState(null)
  const [appNotice, setAppNotice] = useState('')
  const [projectToDelete, setProjectToDelete] = useState(null)
  const [deferredPrompt, setDeferredPrompt] = useState(null)

  useEffect(() => {
    if (!currentProject) return
    const onKeyDown = (event) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setShowSearchModal(prev => !prev)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [currentProject])

  // AI & Updates
  const [dailyUpdate, setDailyUpdate] = useState('')
  const [isAnalyzing, setIsAnalyzing] = useState(false)
  const [analysisError, setAnalysisError] = useState(null)
  const [activeProposal, setActiveProposal] = useState(null)
  const [reviewNotice, setReviewNotice] = useState('')
  const reviewPending = useRef(false)
  const selectedProjectRef = useRef(selectedProjectId)
  selectedProjectRef.current = selectedProjectId

  // Stage & Tasks
  const [newTaskInputs, setNewTaskInputs] = useState({})

  // Decisions form
  const [isAddingDecision, setIsAddingDecision] = useState(false)
  const [newDecisionForm, setNewDecisionForm] = useState({ title: '', decision: '', reasoning: '', status: 'active' })
  const [editingDecisionId, setEditingDecisionId] = useState(null)
  const [editDecisionForm, setEditDecisionForm] = useState({ title: '', decision: '', reasoning: '', status: 'active' })

  // Blockers form
  const [isAddingBlocker, setIsAddingBlocker] = useState(false)
  const [newBlockerForm, setNewBlockerForm] = useState({ description: '', resolution_needed: '' })
  const [editingBlockerId, setEditingBlockerId] = useState(null)
  const [editBlockerForm, setEditBlockerForm] = useState({ description: '', resolution_needed: '' })

  // Server health
  const [serverHealth, setServerHealth] = useState({ hasApiKey: false, ready: false, connected: false, model: 'Gemini 2.5 Flash' })

  // Project-scoped drafts must not follow the user into another workspace.
  useEffect(() => {
    setActiveProposal(null)
    setAnalysisError(null)
    setReviewNotice('')
    setShowQuickLogModal(false)
    setDailyUpdate('')
    setNewTaskInputs({})
    setIsAddingDecision(false)
    setEditingDecisionId(null)
    setNewDecisionForm({ title: '', decision: '', reasoning: '', status: 'active' })
    setIsAddingBlocker(false)
    setEditingBlockerId(null)
    setNewBlockerForm({ description: '', resolution_needed: '' })
    setProjectToDelete(null)
    setShowSampleReset(false)
    setSelectedSampleTaskId(null)
    setSampleNotice('')
  }, [selectedProjectId])

  // Theme synchronization with document
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
    try {
      localStorage.setItem('mylog_theme', theme)
    } catch {}
  }, [theme])

  // PWA install listener
  useEffect(() => {
    const handleBeforeInstall = (e) => {
      e.preventDefault()
      setDeferredPrompt(e)
    }
    window.addEventListener('beforeinstallprompt', handleBeforeInstall)
    return () => window.removeEventListener('beforeinstallprompt', handleBeforeInstall)
  }, [])

  // Health check
  useEffect(() => {
    portfolioFetch('/api/health', { signal: AbortSignal.timeout(10000) })
      .then((res) => { if (!res.ok) throw new Error('Health check failed'); return res.json() })
      .then((data) => {
        setServerHealth({ hasApiKey: Boolean(data.hasApiKey), ready: true, connected: true, model: data.model })
      })
      .catch(() => {
        setServerHealth({ hasApiKey: false, ready: true, connected: false, model: 'google/gemini-2.5-flash' })
      })
  }, [])

  // Load projects
  async function loadProjects() {
    setProjectsLoading(true)
    setProjectsError(null)
    try {
      const res = await request('/api/projects', { signal: AbortSignal.timeout(30000) })
      if (!res.ok) throw new Error('Could not load your workspaces.')
      const data = await res.json()
      if (!Array.isArray(data)) throw new Error('Unexpected workspace response. Please retry.')
      setProjects(data)
    } catch (err) {
      setProjectsError(err.name === 'TimeoutError'
        ? 'The workspace server is taking longer than expected. Try loading your projects again.'
        : err.message || 'Could not load your workspaces.')
    } finally { setProjectsLoading(false) }
  }

  useEffect(() => {
    loadProjects()
  }, [])

  // Load selected project details
  useEffect(() => {
    if (!selectedProjectId) {
      setCurrentProject(null)
      return
    }

    let isMounted = true
    setCurrentProject(null)
    setProjectError(null)
    setIsLoadingProject(true)

    request(`/api/projects/${selectedProjectId}`, { signal: AbortSignal.timeout(10000) })
      .then((res) => {
        if (!res.ok) throw new Error('Project not found')
        return res.json()
      })
      .then((data) => {
        if (isMounted) {
          setCurrentProject(data)
          setProjectNameInput(data.name || '')
          setProjectDescInput(data.description || '')
          setIsLoadingProject(false)
        }
      })
      .catch((err) => {
        console.error('Failed to load project details:', err)
        if (isMounted) {
          setIsLoadingProject(false)
          setProjectError('Could not load this workspace. Retry or return to your projects.')
        }
      })

    return () => {
      isMounted = false
    }
  }, [selectedProjectId, projectLoadAttempt])

  // Sync inputs
  useEffect(() => {
    if (currentProject) {
      setProjectNameInput(currentProject.name || '')
      setProjectDescInput(currentProject.description || '')
    }
  }, [currentProject?.id, currentProject?.name, currentProject?.description])

  // Create Project from Landing Page or Modal
  async function handleCreateProject(name, description, extras = {}) {
    const trimmed = (name || '').trim()
    if (!trimmed) throw new Error('Enter a project name.')

    let res
    try {
      res = await request('/api/projects', {
        method: 'POST',
        signal: AbortSignal.timeout(10000),
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: trimmed,
          description: description?.trim() || '',
          problem: extras.problem?.trim() || '',
          target_user: extras.target_user?.trim() || '',
          outcome: extras.outcome?.trim() || '',
          template: extras.template || 'blank',
        }),
      })
    } catch {
      throw new Error('Could not confirm the save. Check your workspace list before retrying.')
    }
    const created = await res.json().catch(() => null)
    if (!res.ok || typeof created?.id !== 'string' || !created.id) {
      throw new Error(res.status === 400 && typeof created?.error === 'string'
        ? created.error
        : 'Could not confirm the save. Check your workspace list before retrying.')
    }
    setProjects(previous => [...previous.filter(project => project.id !== created.id), created])
    setSelectedProjectId(created.id)
    setActiveTab('overview')
  }

  async function handleImportProject(payload) {
    const res = await request('/api/projects/import', {
      method: 'POST',
      signal: AbortSignal.timeout(10000),
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
    const created = await res.json().catch(() => null)
    if (!res.ok || typeof created?.id !== 'string' || !created.id) {
      throw new Error(created?.error || 'Could not import this workspace JSON.')
    }
    setProjects(previous => [...previous.filter(project => project.id !== created.id), created])
    setSelectedProjectId(created.id)
    setActiveTab('overview')
    return created
  }

  // Rename Project from inside Workspace
  async function handleCommitProjectName(newName) {
    if (!currentProject) return
    const trimmed = (newName || '').trim()
    if (!trimmed || trimmed === currentProject.name) {
      setProjectNameInput(currentProject.name)
      return
    }

    const projectId = currentProject.id
    setCurrentProject((prev) => (prev && prev.id === projectId ? { ...prev, name: trimmed } : prev))
    setProjects((prev) => prev.map((p) => (p.id === projectId ? { ...p, name: trimmed } : p)))
    setProjectNameInput(trimmed)

    try {
      const res = await request(`/api/projects/${projectId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: trimmed }),
      })
      if (res.ok) {
        const updated = await res.json()
        setCurrentProject((prev) => (prev && prev.id === projectId ? { ...prev, ...updated, name: updated.name } : prev))
        await loadProjects()
      }
    } catch (err) {
      console.error('Failed to update project name:', err)
      await loadProjects()
    }
  }

  // Rename Project from Landing Page card inline
  async function handleRenameProjectFromCard(projectId, newName) {
    const trimmed = (newName || '').trim()
    if (!trimmed) return

    setProjects((prev) => prev.map((p) => (p.id === projectId ? { ...p, name: trimmed } : p)))
    if (currentProject && currentProject.id === projectId) {
      setCurrentProject((prev) => ({ ...prev, name: trimmed }))
      setProjectNameInput(trimmed)
    }

    try {
      const res = await request(`/api/projects/${projectId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: trimmed }),
      })
      if (res.ok) {
        await loadProjects()
      }
    } catch (err) {
      console.error('Failed to rename project from card:', err)
      await loadProjects()
    }
  }

  // Update Project Description
  async function handleCommitProjectDescription(newDesc) {
    if (!currentProject) return
    const trimmed = (newDesc || '').trim()
    if (trimmed === (currentProject.description || '').trim()) return

    setCurrentProject((prev) => (prev ? { ...prev, description: trimmed } : prev))
    setProjects((prev) => prev.map((p) => (p.id === currentProject.id ? { ...p, description: trimmed } : p)))

    try {
      await request(`/api/projects/${currentProject.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ description: trimmed }),
      })
    } catch (err) {
      console.error('Failed to update project description:', err)
    }
  }

  // Delete Project
  async function handleDeleteProject(projectId) {
    if (!projectId) return
    try {
      const res = await request(`/api/projects/${projectId}`, {
        method: 'DELETE',
      })
      if (res.ok) {
        setProjectToDelete(null)
        const remaining = projects.filter((p) => p.id !== projectId)
        setProjects(remaining)
        if (selectedProjectId === projectId) {
          setSelectedProjectId(null)
          setCurrentProject(null)
        }
        await loadProjects()
      } else {
        const data = await res.json().catch(() => ({}))
        setProjectToDelete(null)
        setAppNotice(data.error || 'Failed to delete project.')
      }
    } catch (err) {
      console.error('Delete project error:', err)
      setProjectToDelete(null)
      setAppNotice('Network error while deleting project.')
    }
  }

  // Decisions
  async function handleCreateDecision(data) {
    if (!currentProject) return
    const payload = data || newDecisionForm
    if (!payload.title?.trim() || !payload.decision?.trim()) return

    try {
      const res = await request(`/api/projects/${currentProject.id}/decisions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      if (res.ok) {
        const pRes = await request(`/api/projects/${currentProject.id}`)
        if (pRes.ok) {
          const fresh = await pRes.json()
          setCurrentProject(fresh)
        }
        setIsAddingDecision(false)
        setNewDecisionForm({ title: '', decision: '', reasoning: '', status: 'active' })
        loadProjects()
      }
    } catch (err) {
      console.error('Failed to create decision:', err)
    }
  }

  async function handleSaveEditDecision(decisionId) {
    if (!currentProject || !editDecisionForm.title?.trim() || !editDecisionForm.decision?.trim()) return
    try {
      const res = await request(`/api/projects/${currentProject.id}/decisions/${decisionId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editDecisionForm),
      })
      if (res.ok) {
        const pRes = await request(`/api/projects/${currentProject.id}`)
        if (pRes.ok) {
          const fresh = await pRes.json()
          setCurrentProject(fresh)
        }
        setEditingDecisionId(null)
        loadProjects()
      }
    } catch (err) {
      console.error('Failed to update decision:', err)
    }
  }

  async function performDeleteDecision(decisionId) {
    if (!currentProject) return
    try {
      const res = await request(`/api/projects/${currentProject.id}/decisions/${decisionId}`, {
        method: 'DELETE',
      })
      if (res.ok) {
        const pRes = await request(`/api/projects/${currentProject.id}`)
        if (pRes.ok) {
          const fresh = await pRes.json()
          setCurrentProject(fresh)
        }
        loadProjects()
      }
    } catch (err) {
      console.error('Failed to delete decision:', err)
    }
  }

  function handleDeleteDecision(decisionId) {
    if (!currentProject) return
    setConfirmDialog({
      title: 'Remove architecture decision',
      body: 'Are you sure you want to remove this architecture decision from active records? Previous revisions are preserved in the prototype history.',
      confirmLabel: 'Remove decision',
      onConfirm: () => performDeleteDecision(decisionId),
    })
  }

  // Blockers
  async function handleCreateBlocker(data) {
    if (!currentProject) return
    const payload = data || newBlockerForm
    if (!payload.description?.trim()) return

    try {
      const res = await request(`/api/projects/${currentProject.id}/blockers`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      if (res.ok) {
        const pRes = await request(`/api/projects/${currentProject.id}`)
        if (pRes.ok) {
          const fresh = await pRes.json()
          setCurrentProject(fresh)
        }
        setIsAddingBlocker(false)
        setNewBlockerForm({ description: '', resolution_needed: '' })
        loadProjects()
      }
    } catch (err) {
      console.error('Failed to create blocker:', err)
    }
  }

  async function handleSaveEditBlocker(blockerId) {
    if (!currentProject || !editBlockerForm.description?.trim()) return
    try {
      const res = await request(`/api/projects/${currentProject.id}/blockers/${blockerId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editBlockerForm),
      })
      if (res.ok) {
        const pRes = await request(`/api/projects/${currentProject.id}`)
        if (pRes.ok) {
          const fresh = await pRes.json()
          setCurrentProject(fresh)
        }
        setEditingBlockerId(null)
        loadProjects()
      }
    } catch (err) {
      console.error('Failed to update blocker:', err)
    }
  }

  async function performDeleteBlocker(blockerId) {
    if (!currentProject) return
    try {
      const res = await request(`/api/projects/${currentProject.id}/blockers/${blockerId}`, {
        method: 'DELETE',
      })
      if (res.ok) {
        const pRes = await request(`/api/projects/${currentProject.id}`)
        if (pRes.ok) {
          const fresh = await pRes.json()
          setCurrentProject(fresh)
        }
        loadProjects()
      }
    } catch (err) {
      console.error('Failed to delete blocker:', err)
    }
  }

  function handleDeleteBlocker(blockerId) {
    if (!currentProject) return
    setConfirmDialog({
      title: 'Resolve technical blocker',
      body: 'Mark this technical blocker resolved and remove it from the active blockers list?',
      confirmLabel: 'Resolve blocker',
      onConfirm: () => performDeleteBlocker(blockerId),
    })
  }

  // Stage & Milestone Operations
  async function saveSampleProject(changes) {
    if (!isSample) throw new Error('Open the sample workspace to use this prototype form.')
    const response = await request(`/api/projects/${selectedProjectId}`, { method: 'PATCH', body: JSON.stringify(changes) })
    if (!response.ok) throw new Error((await response.json()).error)
    setCurrentProject(sampleWorkspace.current.snapshot())
    setProjectDescInput(sampleWorkspace.current.snapshot().description)
  }

  async function saveSampleTask(id, changes) {
    if (!isSample) throw new Error('Open the sample workspace to edit prototype details.')
    const response = await request(`/api/projects/${selectedProjectId}/tasks/${id}`, { method: 'PATCH', body: JSON.stringify(changes) })
    if (!response.ok) throw new Error((await response.json()).error)
    setCurrentProject(sampleWorkspace.current.snapshot())
    setSampleNotice('Task details saved in this sample. Verification evidence is unchanged.')
  }

  async function saveWorkspaceFields(path, changes) {
    let response
    try {
      response = await request(path, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(changes),
        signal: AbortSignal.timeout(10000),
      })
    } catch {
      throw new Error('Could not confirm the save. Your edits are still here. Try again.')
    }
    const result = await response.json().catch(() => null)
    if (!response.ok || !result) throw new Error(result?.error || 'Could not confirm the save. Your edits are still here. Try again.')
    return result
  }

  async function saveProjectBrief(changes) {
    const projectId = currentProject.id
    const saved = await saveWorkspaceFields(`/api/projects/${projectId}`, changes)
    if (saved.id !== projectId || !confirmsFields(saved, changes)) throw new Error('The server did not confirm all edited fields. Your draft is still here.')
    setCurrentProject(previous => previous?.id === projectId ? { ...previous, ...changes, updated_at: saved.updated_at } : previous)
    if ('description' in changes || 'client' in changes) {
      setProjects(previous => previous.map(project => project.id === projectId
        ? { ...project, description: saved.description, client: saved.client || '' } : project))
    }
  }

  async function saveProjectTask(taskId, changes) {
    const projectId = currentProject.id
    const saved = await saveWorkspaceFields(`/api/projects/${projectId}/tasks/${taskId}`, changes)
    if (saved.success !== true || (canSavePlanningFields(currentProject, 'extendedTask') &&
        (saved.task?.id !== taskId || !confirmsFields(saved.task, changes)))) {
      throw new Error('The server did not confirm all task fields. Your draft is still here.')
    }
    setCurrentProject(previous => {
      if (previous?.id !== projectId) return previous
      const stages = previous.stages.map(stage => {
        if (!stage.milestones.some(milestone => milestone.tasks.some(task => task.id === taskId))) return stage
        const milestones = stage.milestones.map(milestone => ({
          ...milestone,
          tasks: milestone.tasks.map(task => task.id === taskId ? { ...task, ...changes } : task),
        }))
        const tasks = milestones.flatMap(milestone => milestone.tasks)
        return { ...stage, milestones, tasks, complete: tasks.length > 0 && tasks.every(task => task.completed) }
      })
      return { ...previous, stages }
    })
    setSampleNotice('Task saved.')
    loadProjects()
  }

  async function changeSampleFollowup(path, method, body) {
    if (!isSample) throw new Error('Open the sample workspace to use this prototype feature.')
    const response = await request(`/api/projects/${selectedProjectId}${path}`, { method, body: JSON.stringify(body) })
    if (!response.ok) throw new Error((await response.json()).error)
    setCurrentProject(sampleWorkspace.current.snapshot())
    if (path === '/sandbox/create' || path === '/recovery/restore') {
      const fresh = sampleWorkspace.current.snapshot()
      setProjectDescInput(fresh.description); setProjectNameInput(fresh.name)
      setSelectedSampleTaskId(null); setSourceNoteId(null); setProjectLoadAttempt(value => value + 1)
    }
  }

  function openSampleTask(id) { guardNavigation(() => { setSelectedSampleTaskId(id); setActiveTab('plan'); setSampleNotice('') }) }
  async function refreshDocumentHistory(projectId) {
    try {
      const response = await request(`/api/projects/${encodeURIComponent(projectId)}`)
      if (!response.ok) return
      const project = await response.json()
      setCurrentProject(previous => previous?.id === projectId ? { ...previous, history: project.history } : previous)
    } catch {
      // The history will reload when the project is reopened.
    }
  }

  async function updateStage(stageIndex, field, value) {
    if (!currentProject) return
    const stage = currentProject.stages[stageIndex]
    if (!stage) return

    setCurrentProject((prev) => {
      if (!prev) return prev
      const updated = prev.stages.map((s, idx) => (idx === stageIndex ? { ...s, [field]: value } : s))
      return { ...prev, stages: updated }
    })

    try {
      if (field === 'complete') {
        await request(`/api/projects/${currentProject.id}/stages/${stage.id}/toggle-complete`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ complete: value }),
        })
        loadProjects()
      } else if (field === 'name') {
        await request(`/api/projects/${currentProject.id}/stages/${stage.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name: value }),
        })
        loadProjects()
      }
    } catch (err) {
      console.error('Failed to update stage:', err)
    }
  }

  async function addStage() {
    if (!currentProject) return
    try {
      const res = await request(`/api/projects/${currentProject.id}/stages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'Next Architecture Stage',
          milestoneName: 'Specification Milestone',
          taskTitle: 'Define initial action item',
        }),
      })
      if (res.ok) {
        const newStage = await res.json()
        setCurrentProject((prev) => (prev ? { ...prev, stages: [...prev.stages, newStage] } : prev))
        loadProjects()
      }
    } catch (err) {
      console.error('Failed to add stage:', err)
    }
  }

  async function deleteStage(stageIndex) {
    if (!currentProject) return
    const stage = currentProject.stages[stageIndex]
    if (!stage) return

    setCurrentProject((prev) => {
      if (!prev) return prev
      return { ...prev, stages: prev.stages.filter((_, idx) => idx !== stageIndex) }
    })

    try {
      await request(`/api/projects/${currentProject.id}/stages/${stage.id}`, {
        method: 'DELETE',
      })
      loadProjects()
    } catch (err) {
      console.error('Failed to delete stage:', err)
    }
  }

  async function toggleTaskComplete(stageIndex, taskId, completed) {
    if (!currentProject) return
    if (isSample) { await saveSampleTask(taskId, { completed }); return }
    setCurrentProject((prev) => {
      if (!prev) return prev
      const updatedStages = prev.stages.map((stage, sIdx) => {
        if (sIdx !== stageIndex) return stage
        const updatedMilestones = (stage.milestones || []).map((m) => ({
          ...m,
          tasks: (m.tasks || []).map((t) => (t.id === taskId ? { ...t, completed } : t)),
        }))
        const allTasks = updatedMilestones.flatMap((m) => m.tasks || [])
        const isComplete = allTasks.length > 0 && allTasks.every((t) => t.completed)
        return {
          ...stage,
          milestones: updatedMilestones,
          tasks: allTasks,
          complete: isComplete,
        }
      })
      return { ...prev, stages: updatedStages }
    })

    try {
      await request(`/api/projects/${currentProject.id}/tasks/${taskId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ completed }),
      })
      loadProjects()
    } catch (err) {
      console.error('Failed to toggle task completion:', err)
    }
  }

  async function updateTaskTitle(taskId, title) {
    if (!currentProject) return
    setCurrentProject((prev) => {
      if (!prev) return prev
      const updatedStages = prev.stages.map((stage) => {
        const updatedMilestones = (stage.milestones || []).map((m) => ({
          ...m,
          tasks: (m.tasks || []).map((t) => (t.id === taskId ? { ...t, title } : t)),
        }))
        const allTasks = updatedMilestones.flatMap((m) => m.tasks || [])
        return {
          ...stage,
          milestones: updatedMilestones,
          tasks: allTasks,
        }
      })
      return { ...prev, stages: updatedStages }
    })

    try {
      await request(`/api/projects/${currentProject.id}/tasks/${taskId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title }),
      })
    } catch (err) {
      console.error('Failed to update task title:', err)
    }
  }

  async function addTaskToStage(stageId, optionalTitle) {
    if (!currentProject) return
    const title = (optionalTitle || newTaskInputs[stageId] || '').trim()
    if (!title) return

    try {
      const res = await request(`/api/projects/${currentProject.id}/stages/${stageId}/tasks`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title }),
      })
      if (res.ok) {
        setNewTaskInputs((prev) => ({ ...prev, [stageId]: '' }))
        const pRes = await request(`/api/projects/${currentProject.id}`)
        if (pRes.ok) {
          const fresh = await pRes.json()
          setCurrentProject(fresh)
        }
        loadProjects()
      }
    } catch (err) {
      console.error('Failed to add task:', err)
    }
  }

  async function deleteTask(taskId) {
    if (!currentProject) return
    try {
      const res = await request(`/api/projects/${currentProject.id}/tasks/${taskId}`, {
        method: 'DELETE',
      })
      if (res.ok) {
        const pRes = await request(`/api/projects/${currentProject.id}`)
        if (pRes.ok) {
          const fresh = await pRes.json()
          setCurrentProject(fresh)
        }
        loadProjects()
      }
    } catch (err) {
      console.error('Failed to delete task:', err)
    }
  }

  async function handleUpdateMilestone(milestoneId, name) {
    if (!currentProject || !milestoneId) return
    try {
      await request(`/api/projects/${currentProject.id}/milestones/${milestoneId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name }),
      })
    } catch (err) {
      console.error('Failed to update milestone:', err)
    }
  }

  // AI Organizer & Updates
  async function handleSendUpdate(explicitText) {
    const updateText = (explicitText || dailyUpdate).trim()
    if (!updateText || !currentProject || reviewPending.current) return false
    if (isSample) {
      try {
        await changeSampleFollowup('/assistant/explain', 'POST', { text: updateText })
        setAnalysisError(null)
        setDailyUpdate('')
        setReviewNotice('Drafted a reviewable proposal in Review.')
        navigateKnowledge('review')
        return true
      } catch (error) {
        setAnalysisError(error.message)
        return false
      }
    }
    if (activeProposal) {
      navigateKnowledge('review')
      setAnalysisError('Apply or discard the current proposal before requesting another.')
      return false
    }

    const projectId = currentProject.id
    reviewPending.current = true
    setIsAnalyzing(true)
    setAnalysisError(null)
    setReviewNotice('')
    try {
      const projectResponse = await request(`/api/projects/${projectId}`, { signal: AbortSignal.timeout(10000) })
      const project = await projectResponse.json().catch(() => null)
      if (!projectResponse.ok || project?.id !== projectId || !project.updated_at) {
        throw new Error('Could not read the current project. Try again before requesting a proposal.')
      }
      if (selectedProjectRef.current !== projectId) return false
      const response = await request('/api/organize-update', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ projectId, updateText }),
        signal: AbortSignal.timeout(45000),
      })
      const proposal = await response.json().catch(() => null)
      if (!response.ok || typeof proposal?.summary !== 'string') {
        throw new Error(proposal?.error || 'Could not prepare a proposal. Try again.')
      }
      if (selectedProjectRef.current !== projectId) return false
      setActiveProposal({ ...proposal, projectId, baseUpdatedAt: project.updated_at })
      setDailyUpdate('')
      navigateKnowledge('review')
      try {
        const chat = await request(`/api/projects/${projectId}/chat`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ role: 'user', text: updateText }),
          signal: AbortSignal.timeout(10000),
        })
        if (!chat.ok) throw new Error('Chat save failed')
        const message = await chat.json()
        if (message?.id && message?.role === 'user') {
          setCurrentProject(previous => previous?.id === projectId
            ? { ...previous, chat_messages: [...(previous.chat_messages || []), message] }
            : previous)
        }
      } catch {
        if (selectedProjectRef.current === projectId) setReviewNotice('The proposal is ready. The chat entry could not be confirmed.')
      }
      return true
    } catch (error) {
      if (selectedProjectRef.current === projectId) setAnalysisError(error.message || 'Could not prepare a proposal.')
      return false
    } finally {
      reviewPending.current = false
      setIsAnalyzing(false)
    }
  }

  async function handleApplyProposal(selectedIds) {
    if (!activeProposal || activeProposal.unavailable || reviewPending.current ||
        activeProposal.projectId !== currentProject?.id) return
    const proposal = selectedProposal(activeProposal, selectedIds)
    if (!proposal) return

    const projectId = currentProject.id
    const path = `/api/projects/${projectId}`
    reviewPending.current = true
    setIsAnalyzing(true)
    setAnalysisError(null)
    setReviewNotice('')
    let sent = false
    try {
      const latest = await request(path, { signal: AbortSignal.timeout(10000) })
      if (!latest.ok) throw new Error('Could not check the current project. Try again.')
      const current = await latest.json()
      if (current?.id !== projectId) throw new Error('The server did not return the current project.')
      if (!activeProposal.baseUpdatedAt || current.updated_at !== activeProposal.baseUpdatedAt) {
        if (selectedProjectRef.current === projectId) {
          setActiveProposal(previous => previous ? { ...previous, unavailable: true } : previous)
          setCurrentProject(current)
          setAnalysisError('The project changed since this proposal was prepared. Discard it and request a fresh proposal.')
        }
        return
      }
      if (selectedProjectRef.current !== projectId) return
      sent = true
      const response = await request(`${path}/apply-proposal`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ proposal }),
        signal: AbortSignal.timeout(15000),
      })
      const result = await response.json()
      if (!response.ok || !result.success || result.project?.id !== projectId) throw new Error('Save not confirmed')
      if (selectedProjectRef.current !== projectId) return
      setCurrentProject(result.project)
      setActiveProposal(null)
      setReviewNotice(`Saved ${result.appliedCount} selected change(s). See Activity for the recorded update.`)
      loadProjects()
    } catch (error) {
      if (selectedProjectRef.current !== projectId) return
      if (sent) {
        setActiveProposal(previous => previous ? { ...previous, unavailable: true } : previous)
        setAnalysisError('Could not confirm which changes were saved. Reopen the project and check Activity before trying again.')
      } else {
        setAnalysisError(error.message)
      }
    } finally {
      reviewPending.current = false
      setIsAnalyzing(false)
    }
  }

  function handleDiscardProposal() {
    if (reviewPending.current) return
    setActiveProposal(null)
    setAnalysisError(null)
    setReviewNotice('Proposal discarded.')
  }

  // PWA Install & Windows Exe Download
  async function handleInstallApp() {
    if (deferredPrompt) {
      deferredPrompt.prompt()
      const { outcome } = await deferredPrompt.userChoice
      if (outcome === 'accepted') {
        setDeferredPrompt(null)
        setShowDownloadModal(false)
      }
    } else {
      setAppNotice('To install as a standalone app, use your browser address bar install icon in Chrome or Edge.')
    }
  }

  function handleDownloadInstaller() {
    window.location.href = '/api/download-installer'
  }

  // Calculate project stats
  const totalStages = currentProject?.stages?.length || 0
  const completedStages = currentProject?.stages?.filter((s) => s.complete)?.length || 0
  const progressPercent = totalStages > 0 ? Math.round((completedStages / totalStages) * 100) : 0

  return (
    <div className="workspace-app-layout">
      {pendingNavigation && <UnsavedChangesDialog pending={pendingNavigation} onStay={() => setPendingNavigation(null)} onDiscard={pending => { setPendingNavigation(null); pending.discards.forEach(discard => discard()); pending.action() }}/>}

      {/* If NO project is selected, show the Landing Page / All Workspaces Dashboard */}
      {!selectedProjectId ? (
        <LandingPage
          projects={projects}
          projectsLoading={projectsLoading}
          projectsError={projectsError}
          onRetryProjects={loadProjects}
          onSelectProject={(id) => {
            setSelectedProjectId(id)
            setActiveProposal(null)
            setActiveTab('overview')
          }}
          onCreateProject={handleCreateProject}
          onImportProject={handleImportProject}
          onDeleteProject={(proj) => setProjectToDelete(proj)}
          onRenameProject={handleRenameProjectFromCard}
          onOpenDownloadModal={() => setShowDownloadModal(true)}
          theme={theme}
          setTheme={setTheme}
          userEmail={ownerEmail || 'Local workspace'}
          onSignOut={onSignOut ? () => guardNavigation(onSignOut) : undefined}
          signingOut={signingOut}
          serverHealth={serverHealth}
        />
      ) : (
        /* When a project is selected, enter its dedicated cockpit view */
        <>
          {/* 1. Project Cockpit Sidebar */}
          <Sidebar
            onSignOut={onSignOut ? () => guardNavigation(onSignOut) : undefined}
            signingOut={signingOut}
            currentProject={currentProject}
            activeTab={activeTab}
            setActiveTab={navigateKnowledge}
            onBackToLanding={() => guardNavigation(() => setSelectedProjectId(null))}
            isCollapsed={isSidebarCollapsed}
            setIsCollapsed={setIsSidebarCollapsed}
            theme={theme}
            setTheme={setTheme}
          />

          {/* 2. Workspace Main Viewport */}
          <div className="workspace-main-area">
            {isSample && <section className="prototype-banner" aria-label="Prototype sample workspace">
              <div><strong>INTERACTIVE PORTFOLIO · FICTIONAL DATA</strong><p>Changes are saved in this browser when storage is available. AI, repository activity and sharing are simulated.</p></div>
              {!showSampleReset ? <button className="btn btn-secondary" onClick={() => setShowSampleReset(true)}>Reset session edits</button> : <div role="group" aria-label="Confirm sample reset">
              <p>Restore this workspace to its state at the start of this visit?</p>
              <button className="btn btn-secondary" onClick={() => setShowSampleReset(false)}>Keep edits</button>
              <button className="btn btn-primary" onClick={() => {
                setCurrentProject(sampleWorkspace.current.reset()); setActiveProposal(null); setAnalysisError(null)
                setNewTaskInputs({}); setIsAddingDecision(false); setEditingDecisionId(null); setIsAddingBlocker(false); setEditingBlockerId(null)
                setShowQuickLogModal(false); setShowSampleReset(false); setSelectedSampleTaskId(null); setSampleNotice(''); setProjectLoadAttempt(n => n + 1)
              }}>Confirm reset</button></div>}
            </section>}
            {!currentProject && <section className="workspace-load-feedback" aria-live="polite">
              <h2>{projectError ? 'Workspace unavailable' : 'Loading workspace…'}</h2>
              {projectError && <><p>{projectError}</p><button className="btn btn-primary" onClick={() => setProjectLoadAttempt(n => n + 1)}>Retry workspace</button></>}
              <button className="btn btn-secondary" onClick={() => setSelectedProjectId(null)}>Back to workspaces</button>
            </section>}
            {currentProject ? (
              <>
                {/* Top Navigation & Workspace Header with Back Button */}
                <TopNav
                  currentProject={currentProject}
                  projectNameInput={projectNameInput}
                  setProjectNameInput={setProjectNameInput}
                  handleCommitProjectName={handleCommitProjectName}
                  onOpenQuickLog={(tab = 'ai') => {
                    setQuickLogInitialTab(tab)
                    setShowQuickLogModal(true)
                  }}
                  onOpenSearch={() => setShowSearchModal(true)}
                  onOpenDeleteModal={() => setProjectToDelete(currentProject)}
                  completedCount={completedStages}
                  totalCount={totalStages}
                  progressPercent={progressPercent}
                  activeTab={activeTab}
                  setActiveTab={navigateKnowledge}
                />

                {/* Active Tab View */}
                <main className="workspace-tab-viewport">
                  {appNotice && (
                    <div className="prototype-panel" role="status">
                      <p>{appNotice}</p>
                      <button type="button" className="btn btn-secondary btn-sm" onClick={() => setAppNotice('')}>Dismiss</button>
                    </div>
                  )}
                  {analysisError && <p role="alert" className="workspace-load-feedback">{analysisError}</p>}
                  {isLoadingProject ? (
                    <div className="tab-loading-state">
                      <div className="loading-spinner" aria-hidden="true"></div>
                      <p>Loading workspace configuration & audit log...</p>
                    </div>
                  ) : (
                    <>
                      {activeProposal && activeTab !== 'review' && (
                        <div className="prototype-panel">
                          <p>A development update is ready for review.</p>
                          <button type="button" className="btn btn-secondary" onClick={() => navigateKnowledge('review')}>Open review</button>
                        </div>
                      )}

                      {!isSample && activeTab === 'review' && (
                        <div className="tab-pane">
                          {reviewNotice && <p role="status">{reviewNotice}</p>}
                          <WorkspaceReview
                            key={activeProposal ? 'pending' : 'empty'}
                            proposal={activeProposal}
                            busy={isAnalyzing}
                            unavailable={activeProposal?.unavailable}
                            onApply={handleApplyProposal}
                            onDiscard={handleDiscardProposal}
                            onOpenUpdate={() => { setQuickLogInitialTab('ai'); setShowQuickLogModal(true) }}
                            onOpenActivity={() => navigateKnowledge('activity')}
                          />
                          <WorkspaceProposals key={currentProject.id} projectId={currentProject.id} onProjectSaved={project => {
                            if (selectedProjectRef.current === project.id) setCurrentProject(project)
                          }} />
                          <ProjectDocuments key={currentProject.id + ':review'} projectId={currentProject.id}
                            request={request} signedIn={Boolean(ownerEmail)} onRevisionApproved={() => refreshDocumentHistory(currentProject.id)} reviewOnly />
                        </div>
                      )}
                      {!isSample && activeTab === 'utilities' && <section className="tab-pane prototype-panel"><h2>Utilities</h2><p>Open your saved task handoff or check the workspace connection.</p><div className="prototype-inline-actions"><button className="btn btn-secondary" onClick={() => navigateKnowledge('knowledge', 'task-handoff')}>Open task handoff</button><button className="btn btn-secondary" onClick={() => navigateKnowledge('activity', 'workspace-connection')}>View connection status</button></div></section>}
                      {activeTab === 'overview' && <div className="tab-pane"><ProjectOverview key={currentProject.id} project={currentProject} onSave={isSample ? saveSampleProject : saveProjectBrief} onOpenTask={openSampleTask} onNavigate={navigateKnowledge}/>{isSample && <SampleProjectCreator onChange={changeSampleFollowup}/>}</div>}
                      {isSample && activeTab === 'review' && <div className="tab-pane">{reviewNotice && <p role="status">{reviewNotice}</p>}<ReviewInbox project={currentProject} onChange={changeSampleFollowup} onOpenTask={openSampleTask} onNavigate={navigateKnowledge}/></div>}
                      {isSample && activeTab === 'utilities' && <div className="tab-pane"><h2>Utilities</h2><StatusSharing project={currentProject} onChange={changeSampleFollowup}/><PrototypeCompletion mode="utilities" project={currentProject} onChange={changeSampleFollowup} onOpenTask={openSampleTask} onNavigate={navigateKnowledge}/></div>}
                      {!isSample && activeTab === 'utilities' && <ProjectStatusSharing key={currentProject.id + ':status'}
                        project={currentProject} request={request} signedIn={Boolean(ownerEmail)} />}
                      {!isSample && activeTab === 'utilities' && <ProjectFollowup key={currentProject.id} project={currentProject}
                        request={request} signedIn={Boolean(ownerEmail)} onNavigate={navigateKnowledge} onOpenTask={openSampleTask}
                        onTaskApproved={async () => {
                          const id = currentProject.id
                          try {
                            const response = await request(`/api/projects/${encodeURIComponent(id)}`)
                            if (!response.ok || selectedProjectRef.current !== id) return
                            const project = await response.json()
                            if (selectedProjectRef.current === id) setCurrentProject(project)
                            loadProjects()
                          } catch {
                            // Reopening the project reloads the approved task.
                          }
                        }} />}

                      {isSample && activeTab === 'knowledge' && (
                        <div className="tab-pane">
                          <nav className="workspace-subtabs" aria-label="Knowledge sections">
                            {[
                              ['definition', 'Definition & scope'],
                              ['decisions', `Decisions (${currentProject.decisions?.length || 0})`],
                              ['documents', `Documents (${currentProject.documents?.length || 0})`],
                              ['meetings', `Meetings & reminders (${currentProject.notes?.length || 0})`],
                              ['exports', 'AI exports & handoff'],
                            ].map(([id, title]) => (
                              <button
                                key={id}
                                type="button"
                                className={`workspace-subtab-btn ${knowledgeSubTab === id ? 'active' : ''}`}
                                onClick={() => setKnowledgeSubTab(id)}
                              >
                                {title}
                              </button>
                            ))}
                          </nav>

                          {knowledgeSubTab === 'definition' && (
                            <LivingSpecTab
                              key={`${currentProject.id}-${projectLoadAttempt}`}
                              section="definition"
                              onScopeChange={(changes) => setCurrentProject(sampleWorkspace.current.updateScope(changes))}
                              onSaveBrief={saveSampleProject}
                              onFollowupChange={changeSampleFollowup}
                              sourceNoteId={sourceNoteId}
                              onOpenTask={openSampleTask}
                              onNavigate={navigateKnowledge}
                              currentProject={currentProject}
                              projectDescInput={projectDescInput}
                              setProjectDescInput={setProjectDescInput}
                              handleCommitProjectDescription={handleCommitProjectDescription}
                            />
                          )}

                          {knowledgeSubTab === 'decisions' && (
                            <DecisionLedgerTab
                              sampleProject={currentProject}
                              onOpenTask={openSampleTask}
                              projectDecisions={currentProject.decisions || []}
                              isAddingDecision={isAddingDecision}
                              setIsAddingDecision={setIsAddingDecision}
                              newDecisionForm={newDecisionForm}
                              setNewDecisionForm={setNewDecisionForm}
                              handleCreateDecision={handleCreateDecision}
                              editingDecisionId={editingDecisionId}
                              setEditingDecisionId={setEditingDecisionId}
                              editDecisionForm={editDecisionForm}
                              setEditDecisionForm={setEditDecisionForm}
                              handleSaveEditDecision={handleSaveEditDecision}
                              handleDeleteDecision={handleDeleteDecision}
                            />
                          )}

                          {knowledgeSubTab === 'documents' && (
                            <DocumentReview
                              project={currentProject}
                              onChange={changeSampleFollowup}
                              onOpenTask={openSampleTask}
                              onNavigate={navigateKnowledge}
                            />
                          )}

                          {knowledgeSubTab === 'meetings' && (
                            <MeetingNotes
                              sourceNoteId={sourceNoteId}
                              project={currentProject}
                              onChange={changeSampleFollowup}
                              onOpenTask={openSampleTask}
                            />
                          )}

                          {knowledgeSubTab === 'exports' && (
                            <ArtifactsTab currentProject={currentProject} />
                          )}
                        </div>
                      )}

                      {!isSample && (activeTab === 'spec' || activeTab === 'knowledge') && (
                        <LivingSpecTab
                          key={`${currentProject.id}-${projectLoadAttempt}`}
                          onSaveBrief={saveProjectBrief}
                          onFollowupChange={changeSampleFollowup}
                          sourceNoteId={sourceNoteId}
                          onOpenTask={openSampleTask}
                          onNavigate={navigateKnowledge}
                          currentProject={currentProject}
                          projectDescInput={projectDescInput}
                          setProjectDescInput={setProjectDescInput}
                          handleCommitProjectDescription={handleCommitProjectDescription}
                        />
                      )}
                      {isSample && activeTab === 'spec' && (
                        <LivingSpecTab
                          key={`${currentProject.id}-${projectLoadAttempt}`}
                          onScopeChange={(changes) => setCurrentProject(sampleWorkspace.current.updateScope(changes))}
                          onSaveBrief={saveSampleProject}
                          onFollowupChange={changeSampleFollowup}
                          sourceNoteId={sourceNoteId}
                          onOpenTask={openSampleTask}
                          onNavigate={navigateKnowledge}
                          currentProject={currentProject}
                          projectDescInput={projectDescInput}
                          setProjectDescInput={setProjectDescInput}
                          handleCommitProjectDescription={handleCommitProjectDescription}
                        />
                      )}
                      {!isSample && activeTab === 'knowledge' && <ProjectMeetings key={currentProject.id} project={currentProject}
                        request={request} sourceNoteId={sourceNoteId} onOpenTask={openSampleTask} onProjectSaved={project => {
                          if (selectedProjectRef.current !== project.id) return
                          setCurrentProject(project)
                          loadProjects()
                        }} />}
                      {!isSample && activeTab === 'knowledge' && <ProjectDocuments key={currentProject.id + ':documents'}
                        projectId={currentProject.id} request={request} signedIn={Boolean(ownerEmail)}
                        onRevisionApproved={() => refreshDocumentHistory(currentProject.id)} />}

                      {activeTab === 'plan' && (
                        <RoadmapTab
                          workspaceProject={currentProject}
                          sampleProject={isSample ? currentProject : null}
                          selectedTaskId={selectedSampleTaskId}
                          onSelectTask={id => guardNavigation(() => {
                            setSelectedSampleTaskId(id)
                            setSampleNotice('')
                          })}
                          onSaveTask={isSample ? saveSampleTask : saveProjectTask}
                          evidenceRequest={request}
                          signedIn={Boolean(ownerEmail)}
                          onFollowupChange={changeSampleFollowup}
                          onNavigate={navigateKnowledge}
                          sampleNotice={sampleNotice}
                          plan={currentProject.stages || []}
                          completedCount={completedStages}
                          totalCount={totalStages}
                          progressPercent={progressPercent}
                          updateStage={updateStage}
                          addStage={addStage}
                          deleteStage={deleteStage}
                          toggleTaskComplete={toggleTaskComplete}
                          updateTaskTitle={updateTaskTitle}
                          addTaskToStage={addTaskToStage}
                          deleteTask={deleteTask}
                          handleUpdateMilestone={handleUpdateMilestone}
                          newTaskInputs={newTaskInputs}
                          setNewTaskInputs={setNewTaskInputs}
                          setCurrentProject={setCurrentProject}
                        />
                      )}

                      {isSample && activeTab === 'plan' && <div className="tab-pane"><PrototypeCompletion mode="plan" project={currentProject} onChange={changeSampleFollowup} onOpenTask={openSampleTask} onNavigate={navigateKnowledge}/></div>}
                      {(!isSample && (activeTab === 'decisions' || activeTab === 'knowledge')) && (
                        <DecisionLedgerTab
                          sampleProject={null}
                          projectDecisions={currentProject.decisions || []}
                          isAddingDecision={isAddingDecision}
                          setIsAddingDecision={setIsAddingDecision}
                          newDecisionForm={newDecisionForm}
                          setNewDecisionForm={setNewDecisionForm}
                          handleCreateDecision={handleCreateDecision}
                          editingDecisionId={editingDecisionId}
                          setEditingDecisionId={setEditingDecisionId}
                          editDecisionForm={editDecisionForm}
                          setEditDecisionForm={setEditDecisionForm}
                          handleSaveEditDecision={handleSaveEditDecision}
                          handleDeleteDecision={handleDeleteDecision}
                        />
                      )}
                      {(isSample && activeTab === 'decisions') && (
                        <DecisionLedgerTab
                          sampleProject={currentProject}
                          onOpenTask={openSampleTask}
                          projectDecisions={currentProject.decisions || []}
                          isAddingDecision={isAddingDecision}
                          setIsAddingDecision={setIsAddingDecision}
                          newDecisionForm={newDecisionForm}
                          setNewDecisionForm={setNewDecisionForm}
                          handleCreateDecision={handleCreateDecision}
                          editingDecisionId={editingDecisionId}
                          setEditingDecisionId={setEditingDecisionId}
                          editDecisionForm={editDecisionForm}
                          setEditDecisionForm={setEditDecisionForm}
                          handleSaveEditDecision={handleSaveEditDecision}
                          handleDeleteDecision={handleDeleteDecision}
                        />
                      )}

                      {!isSample && activeTab === 'knowledge' && (
                        <div className="tab-pane">
                          <TaskContext key={currentProject.id} currentProject={currentProject} />
                        </div>
                      )}

                      {(activeTab === 'monitor' || activeTab === 'activity') && (
                        <MonitorTab
                          key={`${currentProject.id}-${projectLoadAttempt}`}
                          focusSection={focusSection}
                          onNavigate={navigateKnowledge}
                          onFollowupChange={changeSampleFollowup}
                          onOpenTask={openSampleTask}
                          currentProject={currentProject}
                          serverHealth={serverHealth}
                          signedIn={Boolean(ownerEmail)}
                          projectBlockers={currentProject.blockers || []}
                          projectHistory={currentProject.history || []}
                          isAddingBlocker={isAddingBlocker}
                          setIsAddingBlocker={setIsAddingBlocker}
                          newBlockerForm={newBlockerForm}
                          setNewBlockerForm={setNewBlockerForm}
                          handleCreateBlocker={handleCreateBlocker}
                          editingBlockerId={editingBlockerId}
                          setEditingBlockerId={setEditingBlockerId}
                          editBlockerForm={editBlockerForm}
                          setEditBlockerForm={setEditBlockerForm}
                          handleSaveEditBlocker={handleSaveEditBlocker}
                          handleDeleteBlocker={handleDeleteBlocker}
                        />
                      )}
                    </>
                  )}

                  {!isLoadingProject && (
                    <footer className="workspace-page-footer" aria-label="Workspace footer">
                      <div className="workspace-footer-meta">
                        <span>{currentProject.name}</span>
                        <span aria-hidden="true">·</span>
                        <span>{currentProject.phase || 'Active'}</span>
                        <span aria-hidden="true">·</span>
                        <span>{isSample ? 'Browser-local memory' : 'Saved workspace'}</span>
                      </div>
                      <nav className="workspace-footer-links" aria-label="Workspace footer navigation">
                        <button type="button" onClick={() => navigateKnowledge('overview')}>Overview</button>
                        <button type="button" onClick={() => setShowSearchModal(true)}>Search (Ctrl/Cmd+K)</button>
                        <button type="button" onClick={() => navigateKnowledge('knowledge', 'project-context-exports')}>Context exports</button>
                        <button type="button" onClick={() => guardNavigation(() => setSelectedProjectId(null))}>All workspaces</button>
                      </nav>
                    </footer>
                  )}
                </main>
              </>
            ) : null}
          </div>
        </>
      )}

      {/* Quick Log Drawer / Modal */}
      {showQuickLogModal && currentProject && (
        <QuickLogModal
          onFollowupChange={changeSampleFollowup}
          onOpenTask={openSampleTask}
          initialTab={quickLogInitialTab}
          onClose={() => setShowQuickLogModal(false)}
          currentProject={currentProject}
          dailyUpdate={dailyUpdate}
          setDailyUpdate={setDailyUpdate}
          isAnalyzing={isAnalyzing}
          handleSendUpdate={(text) => {
            handleSendUpdate(text)
            setShowQuickLogModal(false)
          }}
          handleCreateDecision={(data) => {
            handleCreateDecision(data)
            setShowQuickLogModal(false)
          }}
          handleCreateBlocker={(data) => {
            handleCreateBlocker(data)
            setShowQuickLogModal(false)
          }}
          addTaskToStage={(stageId, title) => {
            addTaskToStage(stageId, title)
            setShowQuickLogModal(false)
          }}
        />
      )}

      {/* Delete Project Confirmation Modal */}
      {projectToDelete && (
        <div className="modal-backdrop" onClick={() => setProjectToDelete(null)} role="dialog" aria-modal="true">
          <div className="modal-card danger-modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <span className="danger-icon" aria-hidden="true">⚠️</span>
              <h3>Delete Workspace</h3>
            </div>
            <p className="modal-body-text">
              Are you sure you want to delete <strong>{projectToDelete.name}</strong>?
              This will permanently remove all milestones, decisions, blockers, and documentation history.
            </p>
            <div className="modal-actions-row">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setProjectToDelete(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-danger"
                onClick={() => handleDeleteProject(projectToDelete.id)}
              >
                Delete Workspace
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Download / Get App Modal */}
      {showDownloadModal && (
        <div className="modal-backdrop" onClick={() => setShowDownloadModal(false)} role="dialog" aria-modal="true">
          <div className="modal-card app-download-modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <span className="app-icon" aria-hidden="true">💻</span>
              <div>
                <h3>MyLog desktop experience</h3>
                <p className="modal-subtitle">This portfolio runs entirely in your browser.</p>
              </div>
            </div>

            <div className="app-download-options">
              <div className="download-option-card">
                <span className="option-badge">PORTFOLIO PREVIEW</span>
                <h4>Direct Standalone App</h4>
                <p>Explore the workspace and its local interactions here. Native installation is outside this preview.</p>
                <button
                  type="button"
                  className="btn btn-primary btn-block"
                  onClick={() => setShowDownloadModal(false)}
                >
                  Continue exploring
                </button>
              </div>

              <div className="download-option-card">
                <span className="option-badge">WINDOWS BUILD</span>
                <h4>Windows Installer (.exe)</h4>
                <p>The production installer is not distributed with this frontend prototype.</p>
                <button
                  type="button"
                  className="btn btn-secondary btn-block"
                  disabled
                >
                  Installer unavailable in preview
                </button>
              </div>
            </div>

            <div className="modal-actions-row" style={{ marginTop: '1.25rem', justifyContent: 'flex-end' }}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setShowDownloadModal(false)}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Global Search / Command Jump Modal */}
      {currentProject && (
        <SearchPaletteModal
          project={currentProject}
          open={showSearchModal}
          onClose={() => setShowSearchModal(false)}
          onSelectTask={openSampleTask}
          onNavigate={navigateKnowledge}
        />
      )}

      {/* In-App Confirmation Modal (replaces native confirm) */}
      {confirmDialog && (
        <div className="modal-backdrop" onClick={() => setConfirmDialog(null)} role="dialog" aria-modal="true">
          <div className="modal-card danger-modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>{confirmDialog.title}</h3>
            </div>
            <p className="modal-body-text">{confirmDialog.body}</p>
            <div className="modal-actions-row">
              <button type="button" className="btn btn-secondary" onClick={() => setConfirmDialog(null)}>Cancel</button>
              <button
                type="button"
                className="btn btn-danger"
                onClick={() => {
                  const action = confirmDialog.onConfirm
                  setConfirmDialog(null)
                  action?.()
                }}
              >
                {confirmDialog.confirmLabel || 'Confirm'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Floating Corner Companion: Animated Lilly Pet & Full Chatbox */}
      <LillyPetAssistant
        isSidebarCollapsed={isSidebarCollapsed}
        currentProject={currentProject}
        projects={projects}
        onSelectProject={(id) => guardNavigation(() => setSelectedProjectId(id))}
        isAnalyzing={isAnalyzing}
        handleSendUpdate={handleSendUpdate}
        activeProposal={activeProposal}
        onOpenReview={() => navigateKnowledge('review')}
      />
    </div>
  )
}
