import UnsavedChangesDialog from './components/UnsavedChangesDialog'
import { useState, useEffect, useRef, useCallback, lazy, Suspense } from 'react'
import { collectUnsavedDiscards } from './utils/draftGuard'
import ProjectOverview from './components/ProjectOverview'
import WelcomePage from './components/WelcomePage'
import LandingPage from './components/LandingPage'
import Sidebar from './components/Sidebar'
import TopNav from './components/TopNav'
import QuickLogModal from './components/QuickLogModal'
import LillyPetAssistant from './components/LillyPetAssistant'
import MeetingNotes from './components/MeetingNotes'
import SearchPaletteModal from './components/SearchPaletteModal'
import SimulationProgressTracker from './components/SimulationProgressTracker'
import { routeWorkspaceRequest } from './prototype/workspace'
import { portfolioStore } from './portfolio/store.js'
import { portfolioFetch } from './portfolio/network.js'

const DocumentReview = lazy(() => import('./components/DocumentReview'))
const StatusSharing = lazy(() => import('./components/StatusSharing'))
const PrototypeCompletion = lazy(() => import('./components/PrototypeCompletion'))
const ArtifactsTab = lazy(() => import('./components/ArtifactsTab'))
const ReviewInbox = lazy(() => import('./components/ReviewInbox'))
const LivingSpecTab = lazy(() => import('./components/LivingSpecTab'))
const RoadmapTab = lazy(() => import('./components/RoadmapTab'))
const DecisionLedgerTab = lazy(() => import('./components/DecisionLedgerTab'))
const MonitorTab = lazy(() => import('./components/MonitorTab'))

export default function App({ ownerEmail, onSignOut, signingOut, onSessionExpired } = {}) {
  const [projects, setProjects] = useState([])
  const [selectedProjectId, setSelectedProjectId] = useState(() => {
    const query = new URLSearchParams(typeof window === 'undefined' ? '' : window.location.search)
    if (query.get('github') === 'review') return query.get('mylog_project')
    return query.get('project') || null
  })
  const [currentProject, setCurrentProject] = useState(null)
  const [projectNameInput, setProjectNameInput] = useState('')
  const [projectDescInput, setProjectDescInput] = useState('')
  const [isLoadingProject, setIsLoadingProject] = useState(false)
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false)
  const [theme, setTheme] = useState(() => {
    try {
      const saved = localStorage.getItem('mylog_theme')
      return ['sakura-light', 'sakura-dark', 'sapphire', 'crimson'].includes(saved) ? saved : 'sakura-light'
    } catch {
      return 'sakura-light'
    }
  })
  const [showWelcome, setShowWelcome] = useState(() => {
    const query = new URLSearchParams(typeof window === 'undefined' ? '' : window.location.search)
    if (query.get('github') === 'review' && query.get('mylog_project')) return false
    if (query.get('project') || query.get('view') === 'workspaces') return false
    return true
  })
  const [openCreateSignal, setOpenCreateSignal] = useState(0)
  const consumeCreateSignal = useCallback(() => setOpenCreateSignal(0), [])
  const [activeTab, setActiveTab] = useState(() =>
    new URLSearchParams(typeof window === 'undefined' ? '' : window.location.search).get('github') === 'review' ? 'activity' : 'overview')
  const [knowledgeSubTab, setKnowledgeSubTab] = useState('definition')
  const [sourceNoteId, setSourceNoteId] = useState(null)
  const [pendingNavigation, setPendingNavigation] = useState(null)
  const [focusRequest, setFocusRequest] = useState(null)
  const focusSeqRef = useRef(0)
  function guardNavigation(action) {
    const discards = collectUnsavedDiscards()
    if (discards.length) setPendingNavigation({ action, discards })
    else action()
  }

  useEffect(() => {
    if (typeof window === 'undefined' || window.location.pathname !== '/') return
    const params = new URLSearchParams(window.location.search)
    if (params.get('github') === 'review') return
    let nextUrl = '/'
    if (selectedProjectId) nextUrl = `/?project=${encodeURIComponent(selectedProjectId)}`
    else if (!showWelcome) nextUrl = '/?view=workspaces'
    if (`${window.location.pathname}${window.location.search}` !== nextUrl) {
      window.history.replaceState(null, '', nextUrl)
    }
    window.dispatchEvent(new CustomEvent('mylog-route-change'))
  }, [selectedProjectId, showWelcome])

  useEffect(() => {
    function onPortfolioNavigate(event) {
      const target = event.detail?.target
      if (target === 'workspaces') {
        guardNavigation(() => {
          setShowWelcome(false)
          setSelectedProjectId(null)
        })
      } else if (target === 'welcome') {
        guardNavigation(() => {
          setSelectedProjectId(null)
          setShowWelcome(true)
        })
      }
    }
    function onPopState() {
      if (window.location.pathname !== '/') return
      const params = new URLSearchParams(window.location.search)
      const nextProject = params.get('github') === 'review'
        ? params.get('mylog_project')
        : (params.get('project') || null)
      const nextWelcome = !(nextProject || params.get('view') === 'workspaces')
      setSelectedProjectId(nextProject)
      setShowWelcome(nextWelcome)
    }
    window.addEventListener('mylog-navigate', onPortfolioNavigate)
    window.addEventListener('popstate', onPopState)
    return () => {
      window.removeEventListener('mylog-navigate', onPortfolioNavigate)
      window.removeEventListener('popstate', onPopState)
    }
  }, [])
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
      if (target === 'plan') setSelectedSampleTaskId(null)
      const resolvedId = noteId
        ? (tab === 'spec' && !noteId.startsWith('meeting-') && noteId !== 'sample-meetings' ? `meeting-${noteId}` : noteId)
        : (tab === 'decisions' ? 'knowledge-decisions' : null)
      focusSeqRef.current += 1
      setFocusRequest(resolvedId ? { id: resolvedId, seq: focusSeqRef.current } : null)
      setActiveTab(target)
    })
  }
  useEffect(() => {
    const targetId = focusRequest?.id
    if (!targetId) return undefined
    let cancelled = false
    let observer = null
    let timeoutId = null
    let rafId = null

    const tryScroll = () => {
      if (cancelled) return false
      const el = document.getElementById(targetId)
      if (!el) return false
      rafId = window.requestAnimationFrame(() => {
        if (!cancelled) document.getElementById(targetId)?.scrollIntoView({ block: 'start' })
      })
      return true
    }

    const immediateTimer = window.setTimeout(() => {
      if (tryScroll()) return
      observer = new MutationObserver(() => {
        if (tryScroll()) {
          observer?.disconnect()
          observer = null
        }
      })
      observer.observe(document.body, { childList: true, subtree: true })
      timeoutId = window.setTimeout(() => {
        observer?.disconnect()
        observer = null
      }, 2000)
    }, 20)

    return () => {
      cancelled = true
      window.clearTimeout(immediateTimer)
      window.clearTimeout(timeoutId)
      if (rafId) window.cancelAnimationFrame(rafId)
      observer?.disconnect()
    }
  }, [activeTab, knowledgeSubTab, focusRequest])

  const sampleWorkspace = useRef(null)
  sampleWorkspace.current = selectedProjectId ? portfolioStore.workspace(selectedProjectId) : null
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
  const [showSearchModal, setShowSearchModal] = useState(false)
  const [lillyOpenSignal, setLillyOpenSignal] = useState(0)
  const [confirmDialog, setConfirmDialog] = useState(null)
  const [appNotice, setAppNotice] = useState('')
  const [projectToDelete, setProjectToDelete] = useState(null)

  useEffect(() => {
    if (!currentProject) return
    const onKeyDown = (event) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setShowSearchModal(prev => !prev)
      } else if (event.key === 'Escape') {
        if (confirmDialog) setConfirmDialog(null)
        else if (projectToDelete) setProjectToDelete(null)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [currentProject, confirmDialog, projectToDelete])

  useEffect(() => {
    if (currentProject || (!confirmDialog && !projectToDelete)) return
    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        if (confirmDialog) setConfirmDialog(null)
        else if (projectToDelete) setProjectToDelete(null)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [currentProject, confirmDialog, projectToDelete])

  // AI & Updates
  const [dailyUpdate, setDailyUpdate] = useState('')
  const [isAnalyzing, setIsAnalyzing] = useState(false)
  const [analysisError, setAnalysisError] = useState(null)
  const [reviewNotice, setReviewNotice] = useState('')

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
  async function loadProjects({ silent = false } = {}) {
    if (!silent) {
      setProjectsLoading(true)
      setProjectsError(null)
    }
    try {
      const res = await request('/api/projects', { signal: AbortSignal.timeout(30000) })
      if (!res.ok) throw new Error('Could not load your workspaces.')
      const data = await res.json()
      if (!Array.isArray(data)) throw new Error('Unexpected workspace response. Please retry.')
      setProjects(data)
    } catch (err) {
      if (!silent) {
        setProjectsError(err.name === 'TimeoutError'
          ? 'The workspace server is taking longer than expected. Try loading your projects again.'
          : err.message || 'Could not load your workspaces.')
      }
    } finally {
      if (!silent) setProjectsLoading(false)
    }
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
        await loadProjects({ silent: true })
      } else {
        setAppNotice('Could not rename workspace. Changes were reverted.')
        await loadProjects({ silent: true })
      }
    } catch (err) {
      console.error('Failed to rename project from card:', err)
      setAppNotice('Could not rename workspace. Changes were reverted.')
      await loadProjects({ silent: true })
    }
  }

  // Update Project Description
  async function handleCommitProjectDescription(newDesc) {
    if (!currentProject) return
    const trimmed = (newDesc || '').trim()
    if (trimmed === (currentProject.description || '').trim()) return

    const previousDesc = currentProject.description || ''
    const projectId = currentProject.id
    setCurrentProject((prev) => (prev && prev.id === projectId ? { ...prev, description: trimmed } : prev))
    setProjects((prev) => prev.map((p) => (p.id === projectId ? { ...p, description: trimmed } : p)))

    try {
      const res = await request(`/api/projects/${projectId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ description: trimmed }),
      })
      if (!res.ok) throw new Error('Failed to save summary.')
      await loadProjects({ silent: true })
    } catch (err) {
      console.error('Failed to update project description:', err)
      setCurrentProject((prev) => (prev && prev.id === projectId ? { ...prev, description: previousDesc } : prev))
      setProjectDescInput(previousDesc)
      setAppNotice('Could not save project summary. Please try again.')
      await loadProjects({ silent: true })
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
          setShowWelcome(false)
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
    if (!currentProject) return false
    const payload = data || newDecisionForm
    if (!payload.title?.trim() || !payload.decision?.trim()) return false

    try {
      const res = await request(`/api/projects/${currentProject.id}/decisions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      if (!res.ok) return false
      const pRes = await request(`/api/projects/${currentProject.id}`)
      if (pRes.ok) {
        const fresh = await pRes.json()
        setCurrentProject(fresh)
      }
      setIsAddingDecision(false)
      setNewDecisionForm({ title: '', decision: '', reasoning: '', status: 'active' })
      loadProjects({ silent: true })
      return true
    } catch (err) {
      console.error('Failed to create decision:', err)
      return false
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
        loadProjects({ silent: true })
      } else {
        setAppNotice('Could not update decision.')
      }
    } catch (err) {
      console.error('Failed to update decision:', err)
      setAppNotice('Could not update decision.')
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
        loadProjects({ silent: true })
      } else {
        setAppNotice('Could not remove decision.')
      }
    } catch (err) {
      console.error('Failed to delete decision:', err)
      setAppNotice('Could not remove decision.')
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
    if (!currentProject) return false
    const payload = data || newBlockerForm
    if (!payload.description?.trim()) return false

    try {
      const res = await request(`/api/projects/${currentProject.id}/blockers`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      if (!res.ok) return false
      const pRes = await request(`/api/projects/${currentProject.id}`)
      if (pRes.ok) {
        const fresh = await pRes.json()
        setCurrentProject(fresh)
      }
      setIsAddingBlocker(false)
      setNewBlockerForm({ description: '', resolution_needed: '' })
      loadProjects({ silent: true })
      return true
    } catch (err) {
      console.error('Failed to create blocker:', err)
      return false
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
        loadProjects({ silent: true })
      } else {
        setAppNotice('Could not update blocker.')
      }
    } catch (err) {
      console.error('Failed to update blocker:', err)
      setAppNotice('Could not update blocker.')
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
        loadProjects({ silent: true })
      } else {
        setAppNotice('Could not resolve blocker.')
      }
    } catch (err) {
      console.error('Failed to delete blocker:', err)
      setAppNotice('Could not resolve blocker.')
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
    if (!isSample || !sampleWorkspace.current) throw new Error('Open a workspace to edit its brief.')
    const response = await request(`/api/projects/${selectedProjectId}`, { method: 'PATCH', body: JSON.stringify(changes) })
    if (!response.ok) throw new Error((await response.json()).error)
    const fresh = sampleWorkspace.current.snapshot()
    setCurrentProject(fresh)
    setProjectDescInput(fresh.description)
    loadProjects({ silent: true })
  }

  async function saveSampleTask(id, changes) {
    if (!isSample || !sampleWorkspace.current) throw new Error('Open a workspace to edit task details.')
    const response = await request(`/api/projects/${selectedProjectId}/tasks/${id}`, { method: 'PATCH', body: JSON.stringify(changes) })
    if (!response.ok) throw new Error((await response.json()).error)
    setCurrentProject(sampleWorkspace.current.snapshot())
    setSampleNotice('Task details saved in this sample. Verification evidence is unchanged.')
    loadProjects({ silent: true })
  }

  async function changeSampleFollowup(path, method, body) {
    if (!isSample || !sampleWorkspace.current) throw new Error('Open a workspace to update records.')
    const response = await request(`/api/projects/${selectedProjectId}${path}`, { method, body: JSON.stringify(body) })
    if (!response.ok) throw new Error((await response.json()).error)
    const fresh = sampleWorkspace.current.snapshot()
    setCurrentProject(fresh)
    loadProjects({ silent: true })
    if (path === '/recovery/restore') {
      setProjectDescInput(fresh.description); setProjectNameInput(fresh.name)
      setSelectedSampleTaskId(null); setSourceNoteId(null); setProjectLoadAttempt(value => value + 1)
    }
    return fresh
  }

  useEffect(() => {
    if (
      activeTab === 'knowledge' &&
      knowledgeSubTab === 'decisions' &&
      currentProject?.id === 'sim-tool' &&
      !(currentProject.tour_signals || []).includes('inspected_adr')
    ) {
      changeSampleFollowup('/tour', 'POST', { complete_signal: 'inspected_adr' }).catch(() => {})
    }
  }, [activeTab, knowledgeSubTab, currentProject?.id])

  const handleExportUsed = useCallback(() => {
    if (currentProject?.simulation_kind) {
      changeSampleFollowup('/tour', 'POST', { complete_signal: 'exported_handoff' }).catch(() => {})
    }
  }, [currentProject?.id, currentProject?.simulation_kind])

  function openSampleTask(id) { guardNavigation(() => { setSelectedSampleTaskId(id); setActiveTab('plan'); setSampleNotice('') }) }

  async function updateStage(stageIndex, field, value) {
    if (!currentProject) return
    const stage = currentProject.stages[stageIndex]
    if (!stage) return
    const prevStages = currentProject.stages

    setCurrentProject((prev) => {
      if (!prev) return prev
      const updated = prev.stages.map((s, idx) => (idx === stageIndex ? { ...s, [field]: value } : s))
      return { ...prev, stages: updated }
    })

    try {
      const url = field === 'complete'
        ? `/api/projects/${currentProject.id}/stages/${stage.id}/toggle-complete`
        : `/api/projects/${currentProject.id}/stages/${stage.id}`
      const res = await request(url, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(field === 'complete' ? { complete: value } : { name: value }),
      })
      if (!res.ok) throw new Error('Could not update stage.')
      if (sampleWorkspace.current) setCurrentProject(sampleWorkspace.current.snapshot())
      loadProjects({ silent: true })
    } catch (err) {
      console.error('Failed to update stage:', err)
      setCurrentProject((prev) => (prev ? { ...prev, stages: prevStages } : prev))
      setAppNotice('Could not update stage. Changes were reverted.')
    }
  }

  async function addStage(options = {}) {
    if (!currentProject) return false
    const isPayload = options && typeof options === 'object' && !('nativeEvent' in options)
    try {
      const res = await request(`/api/projects/${currentProject.id}/stages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: (isPayload && options.name) || (currentProject.stages?.length ? 'Next Architecture Stage' : 'Stage 1 · Core Work'),
          milestoneName: (isPayload && options.milestoneName) || 'Specification Milestone',
          taskTitle: (isPayload && options.taskTitle) || 'Define initial action item',
        }),
      })
      if (!res.ok) throw new Error('Could not add stage.')
      const pRes = await request(`/api/projects/${currentProject.id}`)
      if (pRes.ok) setCurrentProject(await pRes.json())
      else {
        const newStage = await res.json()
        setCurrentProject((prev) => (prev ? { ...prev, stages: [...prev.stages, newStage] } : prev))
      }
      loadProjects({ silent: true })
      return true
    } catch (err) {
      console.error('Failed to add stage:', err)
      setAppNotice('Could not add stage.')
      return false
    }
  }

  async function deleteStage(stageIndex) {
    if (!currentProject) return
    const stage = currentProject.stages[stageIndex]
    if (!stage) return
    const prevStages = currentProject.stages

    setCurrentProject((prev) => {
      if (!prev) return prev
      return { ...prev, stages: prev.stages.filter((_, idx) => idx !== stageIndex) }
    })

    try {
      const res = await request(`/api/projects/${currentProject.id}/stages/${stage.id}`, {
        method: 'DELETE',
      })
      if (!res.ok) throw new Error('Could not delete stage.')
      if (sampleWorkspace.current) setCurrentProject(sampleWorkspace.current.snapshot())
      loadProjects({ silent: true })
    } catch (err) {
      console.error('Failed to delete stage:', err)
      setCurrentProject((prev) => (prev ? { ...prev, stages: prevStages } : prev))
      setAppNotice('Could not delete stage. Changes were reverted.')
    }
  }

  async function toggleTaskComplete(stageIndex, taskId, completed) {
    if (!currentProject) return
    await saveSampleTask(taskId, { completed })
  }

  async function updateTaskTitle(taskId, title) {
    if (!currentProject) return
    const prevStages = currentProject.stages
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
      const res = await request(`/api/projects/${currentProject.id}/tasks/${taskId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title }),
      })
      if (!res.ok) throw new Error('Could not update task title.')
      if (sampleWorkspace.current) setCurrentProject(sampleWorkspace.current.snapshot())
    } catch (err) {
      console.error('Failed to update task title:', err)
      setCurrentProject((prev) => (prev ? { ...prev, stages: prevStages } : prev))
      setAppNotice('Could not rename task. Changes were reverted.')
    }
  }

  async function addTaskToStage(stageId, optionalTitle) {
    if (!currentProject) return false
    const title = (optionalTitle || newTaskInputs[stageId] || '').trim()
    if (!title) return false

    try {
      const res = await request(`/api/projects/${currentProject.id}/stages/${stageId}/tasks`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title }),
      })
      if (!res.ok) return false
      setNewTaskInputs((prev) => ({ ...prev, [stageId]: '' }))
      const pRes = await request(`/api/projects/${currentProject.id}`)
      if (pRes.ok) {
        const fresh = await pRes.json()
        setCurrentProject(fresh)
      }
      loadProjects({ silent: true })
      return true
    } catch (err) {
      console.error('Failed to add task:', err)
      setAppNotice('Could not add task.')
      return false
    }
  }

  async function deleteTask(taskId) {
    if (!currentProject) return
    try {
      const res = await request(`/api/projects/${currentProject.id}/tasks/${taskId}`, {
        method: 'DELETE',
      })
      if (!res.ok) throw new Error('Could not delete task.')
      const pRes = await request(`/api/projects/${currentProject.id}`)
      if (pRes.ok) {
        const fresh = await pRes.json()
        setCurrentProject(fresh)
      }
      loadProjects({ silent: true })
    } catch (err) {
      console.error('Failed to delete task:', err)
      setAppNotice('Could not delete task.')
    }
  }

  async function handleUpdateMilestone(milestoneId, name) {
    if (!currentProject || !milestoneId) return
    try {
      const res = await request(`/api/projects/${currentProject.id}/milestones/${milestoneId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name }),
      })
      if (!res.ok) throw new Error('Could not update milestone.')
      if (sampleWorkspace.current) setCurrentProject(sampleWorkspace.current.snapshot())
      loadProjects({ silent: true })
    } catch (err) {
      console.error('Failed to update milestone:', err)
      setAppNotice('Could not update milestone.')
    }
  }

  // AI Organizer & Updates
  async function handleSendUpdate(explicitText, options = {}) {
    const updateText = (explicitText || dailyUpdate).trim()
    if (!updateText || !currentProject || isAnalyzing) return false
    setIsAnalyzing(true)
    try {
      const prevCount = (currentProject.update_proposals || []).length
      const updated = await changeSampleFollowup('/assistant/explain', 'POST', {
        text: updateText,
        allProjects: projects,
        uiContext: {
          screen: selectedProjectId ? activeTab : (showWelcome ? 'welcome' : 'landing'),
          knowledgeSubTab,
          selectedTaskId: selectedSampleTaskId,
        },
      })
      const addedProposal = (updated?.update_proposals?.length || 0) > prevCount
      setAnalysisError(null)
      setDailyUpdate('')
      if (addedProposal) setReviewNotice('Drafted a reviewable proposal in Review.')
      if (!options?.stayInChat && addedProposal) navigateKnowledge('review')
      return true
    } catch (error) {
      setAnalysisError(error.message)
      return false
    } finally {
      setIsAnalyzing(false)
    }
  }

  // Calculate project stats
  const totalStages = currentProject?.stages?.length || 0
  const completedStages = currentProject?.stages?.filter((s) => s.complete)?.length || 0
  const progressPercent = totalStages > 0 ? Math.round((completedStages / totalStages) * 100) : 0

  return (
    <div className="workspace-app-layout">
      {pendingNavigation && <UnsavedChangesDialog pending={pendingNavigation} onStay={() => setPendingNavigation(null)} onDiscard={pending => { setPendingNavigation(null); pending.discards.forEach(discard => discard()); pending.action() }}/>}

      {/* Front-door Welcome Page or Workspaces Directory */}
      {!selectedProjectId ? (
        showWelcome ? (
          <WelcomePage
            projects={projects}
            projectsLoading={projectsLoading}
            onStartWalkthrough={async (id) => {
              const targetWorkspace = portfolioStore.workspace(id)
              if (targetWorkspace) {
                await targetWorkspace.request(`/api/projects/${id}/tour`, {
                  method: 'POST',
                  body: JSON.stringify({ reset: true }),
                }).catch(() => {})
              }
              setShowWelcome(false)
              setSelectedProjectId(id)
              setActiveTab('overview')
            }}
            onEnterWorkspaces={() => setShowWelcome(false)}
            onCreateWorkspace={() => {
              setShowWelcome(false)
              setOpenCreateSignal(n => n + 1)
            }}
            onSelectProject={async (id, options = {}) => {
              if (options?.startTour) {
                const targetWorkspace = portfolioStore.workspace(id)
                if (targetWorkspace) {
                  await targetWorkspace.request(`/api/projects/${id}/tour`, {
                    method: 'POST',
                    body: JSON.stringify({ reset: true }),
                  }).catch(() => {})
                }
              }
              setShowWelcome(false)
              setSelectedProjectId(id)
              setActiveTab('overview')
            }}
            onOpenLilly={() => setLillyOpenSignal(n => n + 1)}
            theme={theme}
            setTheme={setTheme}
            serverHealth={serverHealth}
          />
        ) : (
          <LandingPage
            projects={projects}
            projectsLoading={projectsLoading}
            projectsError={projectsError}
            onRetryProjects={loadProjects}
            onBackToWelcome={() => setShowWelcome(true)}
            openCreateSignal={openCreateSignal}
            onCreateModalConsumed={consumeCreateSignal}
            onSelectProject={async (id, options = {}) => {
              if (options?.startTour) {
                const targetWorkspace = portfolioStore.workspace(id)
                if (targetWorkspace) {
                  await targetWorkspace.request(`/api/projects/${id}/tour`, {
                    method: 'POST',
                    body: JSON.stringify({ reset: true }),
                  }).catch(() => {})
                }
              }
              setShowWelcome(false)
              setSelectedProjectId(id)
              setActiveTab('overview')
            }}
            onCreateProject={handleCreateProject}
            onImportProject={handleImportProject}
            onDeleteProject={(proj) => setProjectToDelete(proj)}
            onRenameProject={handleRenameProjectFromCard}
            theme={theme}
            setTheme={setTheme}
            userEmail={ownerEmail || 'Local workspace'}
            onSignOut={onSignOut ? () => guardNavigation(onSignOut) : undefined}
            signingOut={signingOut}
            serverHealth={serverHealth}
          />
        )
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
            onBackToLanding={() => guardNavigation(() => { setShowWelcome(false); setSelectedProjectId(null) })}
            isCollapsed={isSidebarCollapsed}
            setIsCollapsed={setIsSidebarCollapsed}
            theme={theme}
            setTheme={setTheme}
          />

          {/* 2. Workspace Main Viewport */}
          <div className="workspace-main-area">
            {isSample && <section className="prototype-banner" aria-label="Prototype sample workspace">
              <div>
                <strong>{currentProject?.simulation_kind ? 'SIMULATION · LOCAL BROWSER STORE' : 'LOCAL WORKSPACE · BROWSER STORE'}</strong>
                <p>
                  {currentProject?.simulation_kind
                    ? 'Saved locally in this browser; commits, checks, agent reports, and exports are simulated safely.'
                    : 'Saved locally in this browser; your brief, roadmap, decisions, and exports stay private to this session.'}
                </p>
              </div>
              <div className="prototype-inline-actions">
                {currentProject?.simulation_kind && currentProject?.tour_steps?.length > 0 && currentProject?.tour_dismissed && (
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => changeSampleFollowup('/tour', 'POST', { dismissed: false })}
                  >
                    Show progress tracker
                  </button>
                )}
                {!showSampleReset ? <button className="btn btn-secondary" onClick={() => setShowSampleReset(true)}>Reset session edits</button> : <div role="group" aria-label="Confirm sample reset">
                <p>Restore this workspace to its state at the start of this visit?</p>
                <button className="btn btn-secondary" onClick={() => setShowSampleReset(false)}>Keep edits</button>
                <button className="btn btn-primary" onClick={() => {
                  setCurrentProject(sampleWorkspace.current.reset()); setAnalysisError(null)
                  setNewTaskInputs({}); setIsAddingDecision(false); setEditingDecisionId(null); setIsAddingBlocker(false); setEditingBlockerId(null)
                  setShowQuickLogModal(false); setShowSampleReset(false); setSelectedSampleTaskId(null); setSampleNotice(''); setProjectLoadAttempt(n => n + 1)
                }}>Confirm reset</button></div>}
              </div>
            </section>}
            {!currentProject && <section className="workspace-load-feedback" aria-live="polite">
              <h2>{projectError ? 'Workspace unavailable' : 'Loading workspace…'}</h2>
              {projectError && <><p>{projectError}</p><button className="btn btn-primary" onClick={() => setProjectLoadAttempt(n => n + 1)}>Retry workspace</button></>}
              <button className="btn btn-secondary" onClick={() => { setShowWelcome(false); setSelectedProjectId(null) }}>Back to workspaces</button>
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
                      <SimulationProgressTracker
                        key={currentProject.id}
                        project={currentProject}
                        onNavigate={navigateKnowledge}
                        onOpenTask={openSampleTask}
                        onOpenLilly={() => setLillyOpenSignal(n => n + 1)}
                        onFollowupChange={changeSampleFollowup}
                      />

                      {activeTab === 'overview' && <div className="tab-pane"><ProjectOverview key={currentProject.id} project={currentProject} onSave={saveSampleProject} onOpenTask={openSampleTask} onNavigate={navigateKnowledge}/></div>}
                      {activeTab === 'review' && (
                        <div className="tab-pane">
                          {reviewNotice && <p role="status">{reviewNotice}</p>}
                          <Suspense fallback={<div className="tab-loading-state"><div className="loading-spinner" aria-hidden="true" /><p>Loading review inbox…</p></div>}>
                            <ReviewInbox project={currentProject} onChange={changeSampleFollowup} onOpenTask={openSampleTask} onNavigate={navigateKnowledge}/>
                          </Suspense>
                        </div>
                      )}
                      {activeTab === 'utilities' && (
                        <div className="tab-pane">
                          <h2>Utilities</h2>
                          <Suspense fallback={<div className="tab-loading-state"><div className="loading-spinner" aria-hidden="true" /><p>Loading utilities…</p></div>}>
                            <StatusSharing project={currentProject} onChange={changeSampleFollowup}/>
                            <PrototypeCompletion mode="utilities" project={currentProject} onChange={changeSampleFollowup} onOpenTask={openSampleTask} onNavigate={navigateKnowledge}/>
                          </Suspense>
                        </div>
                      )}

                      {activeTab === 'knowledge' && (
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
                                onClick={() => {
                                  setSourceNoteId(null)
                                  setFocusRequest(null)
                                  setKnowledgeSubTab(id)
                                }}
                              >
                                {title}
                              </button>
                            ))}
                          </nav>

                          <Suspense fallback={<div className="tab-loading-state"><div className="loading-spinner" aria-hidden="true" /><p>Loading knowledge section…</p></div>}>
                            {knowledgeSubTab === 'definition' && (
                              <LivingSpecTab
                                key={`${currentProject.id}-${projectLoadAttempt}`}
                                section="definition"
                                onScopeChange={(changes) => setCurrentProject(sampleWorkspace.current.updateScope(changes))}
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
                              <ArtifactsTab
                                currentProject={currentProject}
                                onArtifactExport={handleExportUsed}
                              />
                            )}
                          </Suspense>
                        </div>
                      )}

                      {activeTab === 'plan' && (
                        <div className="tab-pane">
                          <Suspense fallback={<div className="tab-loading-state"><div className="loading-spinner" aria-hidden="true" /><p>Loading roadmap &amp; tasks…</p></div>}>
                            <RoadmapTab
                              workspaceProject={currentProject}
                              sampleProject={currentProject}
                              selectedTaskId={selectedSampleTaskId}
                              onSelectTask={id => guardNavigation(() => {
                                setSelectedSampleTaskId(id)
                                setSampleNotice('')
                              })}
                              onSaveTask={saveSampleTask}
                              onFollowupChange={changeSampleFollowup}
                              onExportUsed={handleExportUsed}
                              focusSection={focusRequest?.id || null}
                              focusSeq={focusRequest?.seq || 0}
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
                          </Suspense>
                        </div>
                      )}

                      {(activeTab === 'monitor' || activeTab === 'activity') && (
                        <div className="tab-pane">
                          <Suspense fallback={<div className="tab-loading-state"><div className="loading-spinner" aria-hidden="true" /><p>Loading activity monitor…</p></div>}>
                            <MonitorTab
                              key={`${currentProject.id}-${projectLoadAttempt}`}
                              focusSection={focusRequest?.id || null}
                              focusSeq={focusRequest?.seq || 0}
                              onNavigate={navigateKnowledge}
                              onFollowupChange={changeSampleFollowup}
                              onExportUsed={handleExportUsed}
                              onOpenTask={openSampleTask}
                              currentProject={currentProject}
                              projectBlockers={currentProject.blockers || []}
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
                          </Suspense>
                        </div>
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
                        <button type="button" onClick={() => guardNavigation(() => { setShowWelcome(false); setSelectedProjectId(null) })}>All workspaces</button>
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
          analysisError={analysisError}
          handleSendUpdate={handleSendUpdate}
          handleCreateDecision={handleCreateDecision}
          handleCreateBlocker={handleCreateBlocker}
          addTaskToStage={addTaskToStage}
          onCreateStageWithTask={(taskTitle) => addStage({ name: 'Stage 1 · Core Work', milestoneName: 'Initial Milestone', taskTitle })}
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
        onSelectProject={(id) => guardNavigation(() => { setShowWelcome(false); setSelectedProjectId(id) })}
        isAnalyzing={isAnalyzing}
        handleSendUpdate={handleSendUpdate}
        activeProposal={null}
        onOpenReview={() => navigateKnowledge('review')}
        openSignal={lillyOpenSignal}
        uiContext={{
          screen: selectedProjectId ? activeTab : (showWelcome ? 'welcome' : 'landing'),
          knowledgeSubTab,
          selectedTaskId: selectedSampleTaskId,
        }}
      />
    </div>
  )
}
