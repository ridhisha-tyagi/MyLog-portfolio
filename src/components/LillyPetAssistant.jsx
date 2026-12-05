import { useState, useEffect, useRef } from 'react'
import { portfolioFetch } from '../portfolio/network.js'

export default function LillyPetAssistant({
  currentProject,
  projects = [],
  onSelectProject,
  isAnalyzing,
  handleSendUpdate,
  activeProposal,
  onOpenReview,
  isSidebarCollapsed,
  openSignal = 0,
  uiContext = null,
}) {
  const [isOpen, setIsOpen] = useState(false)
  const [bubbleVisible, setBubbleVisible] = useState(true)
  const [inputText, setInputText] = useState('')
  const [bubbleText, setBubbleText] = useState('Hi! Ask me about any project or draft an edit.')
  const [landingMessages, setLandingMessages] = useState([])
  const [landingBusy, setLandingBusy] = useState(false)
  const chatScrollRef = useRef(null)

  useEffect(() => {
    if (openSignal > 0) {
      setIsOpen(true)
      setBubbleVisible(false)
    }
  }, [openSignal])

  useEffect(() => {
    if (isOpen && chatScrollRef.current) {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight
    }
  }, [isOpen, currentProject?.chat_messages, landingMessages, isAnalyzing, landingBusy, activeProposal])

  useEffect(() => {
    if (!isOpen) return
    const onKeyDown = (event) => {
      if (event.key === 'Escape') setIsOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [isOpen])

  const pendingProposals = (currentProject?.update_proposals || []).filter(item => item.status === 'pending')
  const hasPendingProposal = Boolean(activeProposal || pendingProposals.length > 0)

  useEffect(() => {
    if (currentProject?.simulation_kind && currentProject?.tour_steps?.length && !currentProject?.tour_dismissed) {
      setBubbleVisible(false)
    }
    if (hasPendingProposal) {
      setBubbleText(`Drafted ${pendingProposals.length || 1} update proposal(s) for ${currentProject?.name || 'your workspace'}. Open Review to inspect.`)
      setBubbleVisible(true)
    } else if (currentProject) {
      if (currentProject.blockers && currentProject.blockers.length > 0) {
        setBubbleText(`Hi, I am Lilly! ${currentProject.name} has ${currentProject.blockers.length} active blocker. Ask me anything.`)
      } else {
        setBubbleText(`Hi, I am Lilly! Ask about ${currentProject.name} or ask me to draft an edit.`)
      }
    } else {
      setBubbleText(`Hi! Ask me about any of your ${projects.length || ''} workspaces.`.trim())
    }
  }, [currentProject?.id, currentProject?.name, currentProject?.blockers?.length, activeProposal, pendingProposals.length, projects.length])

  async function sendLandingQuestion(rawText) {
    const trimmed = rawText.trim()
    if (!trimmed || landingBusy) return false
    const stamp = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    setLandingBusy(true)
    try {
      const response = await portfolioFetch('/api/assistant/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: trimmed, uiContext: uiContext || { screen: 'landing' } }),
      })
      const data = await response.json().catch(() => null)
      const reply = response.ok
        ? (data?.reply || 'No response available right now.')
        : (data?.error || 'Could not reach Lilly right now. Please try again.')
      setLandingMessages(prev => [
        ...prev,
        { role: 'user', text: trimmed, timestamp: stamp },
        { role: 'assistant', text: reply, timestamp: stamp },
      ])
      return response.ok
    } catch {
      setLandingMessages(prev => [
        ...prev,
        { role: 'user', text: trimmed, timestamp: stamp },
        { role: 'assistant', text: 'Could not reach Lilly right now. Please check your connection and try again.', timestamp: stamp },
      ])
      return false
    } finally {
      setLandingBusy(false)
    }
  }

  async function handleFormSubmit(e) {
    if (e) e.preventDefault()
    const trimmed = inputText.trim()
    if (!trimmed || isAnalyzing || landingBusy) return
    if (!currentProject) {
      if (await sendLandingQuestion(trimmed)) setInputText('')
      return
    }
    if (await handleSendUpdate(trimmed, { stayInChat: true })) setInputText('')
  }

  function handleQuickPrompt(promptText) {
    if (isAnalyzing || landingBusy) return
    if (!currentProject) {
      sendLandingQuestion(promptText)
      return
    }
    handleSendUpdate(promptText, { stayInChat: true })
  }

  const messages = currentProject ? (currentProject.chat_messages || []) : landingMessages
  const busy = isAnalyzing || landingBusy

  const quickPrompts = currentProject
    ? [
        { label: 'What am I looking at?', prompt: 'What am I looking at right now?' },
        { label: 'What is MyLog?', prompt: 'What is MyLog?' },
        { label: 'What is blocking progress?', prompt: 'What is blocking progress or failing tests right now?' },
        { label: 'What should I work on next?', prompt: 'What should I work on next?' },
        { label: 'Draft task edit', prompt: 'Add task: add regression check for edge cases' },
      ]
    : [
        { label: 'What is MyLog?', prompt: 'What is MyLog?' },
        { label: 'What am I looking at?', prompt: 'What am I looking at right now?' },
        { label: 'Summarize all projects', prompt: 'Summarize all active workspaces right now.' },
        { label: 'Where are open blockers?', prompt: 'Which project has active blockers or failing tests?' },
      ]

  return (
    <aside className={`lilly-companion-container ${currentProject?.isPrototype && !isOpen ? 'sample-resting' : ''} ${isSidebarCollapsed ? 'sample-compact' : ''}`} aria-label="Lilly AI Companion">
      {!isOpen && (
        <div className="lilly-pet-wrapper">
          {bubbleVisible && (
            <div
              className="lilly-speech-bubble"
              onClick={() => setIsOpen(true)}
              role="button"
              tabIndex={0}
              title="Click to open Lilly Assistant"
            >
              <div className="bubble-content">
                <span className="bubble-text">{bubbleText}</span>
              </div>
              <button
                type="button"
                className="bubble-close-btn"
                onClick={(e) => {
                  e.stopPropagation()
                  setBubbleVisible(false)
                }}
                title="Dismiss speech bubble"
                aria-label="Dismiss speech bubble"
              >
                ✕
              </button>
              <div className="bubble-arrow" aria-hidden="true"></div>
            </div>
          )}

          <button
            type="button"
            className="lilly-pet-avatar-btn"
            onClick={() => {
              setIsOpen(true)
              setBubbleVisible(false)
            }}
            title="Open Lilly Assistant"
            aria-label="Open Lilly AI chatbox"
          >
            <div className="pet-mascot-animation">
              <svg
                className="pet-svg cat-svg"
                viewBox="0 0 100 100"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
              >
                <g className="cat-ear-group left-ear-group">
                  <path
                    className="cat-ear-outer"
                    d="M17 48 C10 16, 26 4, 43 26 Z"
                    fill="#fb7185"
                    stroke="#e11d48"
                    strokeWidth="2.5"
                    strokeLinejoin="round"
                  />
                  <path
                    className="cat-ear-inner"
                    d="M22 43 C17 21, 29 12, 39 27 Z"
                    fill="#ffe4e8"
                  />
                  <path
                    d="M26 34 Q31 28 34 33"
                    stroke="#fda4af"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    fill="none"
                  />
                </g>

                <g className="cat-ear-group right-ear-group">
                  <path
                    className="cat-ear-outer"
                    d="M83 48 C90 16, 74 4, 57 26 Z"
                    fill="#fb7185"
                    stroke="#e11d48"
                    strokeWidth="2.5"
                    strokeLinejoin="round"
                  />
                  <path
                    className="cat-ear-inner"
                    d="M78 43 C83 21, 71 12, 61 27 Z"
                    fill="#ffe4e8"
                  />
                  <path
                    d="M74 34 Q69 28 66 33"
                    stroke="#fda4af"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    fill="none"
                  />
                </g>

                <ellipse cx="50" cy="59" rx="36" ry="29" fill="#ffffff" stroke="#f43f5e" strokeWidth="2.5" />
                <ellipse cx="50" cy="67" rx="22" ry="16" fill="#fff1f3" />

                <ellipse cx="26" cy="63" rx="5.5" ry="3.5" fill="#fda4af" opacity="0.8" />
                <ellipse cx="74" cy="63" rx="5.5" ry="3.5" fill="#fda4af" opacity="0.8" />

                <g className="cat-whiskers">
                  <path d="M12 59 Q23 61 31 62" stroke="#fda4af" strokeWidth="1.8" strokeLinecap="round" />
                  <path d="M10 65 Q22 65 31 64" stroke="#fda4af" strokeWidth="1.8" strokeLinecap="round" />
                  <path d="M13 71 Q23 69 32 67" stroke="#fda4af" strokeWidth="1.8" strokeLinecap="round" />
                  <path d="M88 59 Q77 61 69 62" stroke="#fda4af" strokeWidth="1.8" strokeLinecap="round" />
                  <path d="M90 65 Q78 65 69 64" stroke="#fda4af" strokeWidth="1.8" strokeLinecap="round" />
                  <path d="M87 71 Q77 69 68 67" stroke="#fda4af" strokeWidth="1.8" strokeLinecap="round" />
                </g>

                <g className="pet-eyes">
                  <ellipse className="pet-eye" cx="36" cy="52" rx="5" ry="6.8" fill="#1e1b4b" />
                  <ellipse className="pet-eye" cx="64" cy="52" rx="5" ry="6.8" fill="#1e1b4b" />
                  <circle cx="34" cy="49.5" r="2.2" fill="#ffffff" />
                  <circle cx="62" cy="49.5" r="2.2" fill="#ffffff" />
                  <circle cx="38" cy="54.5" r="1.2" fill="#ffffff" />
                  <circle cx="66" cy="54.5" r="1.2" fill="#ffffff" />
                </g>

                <g className="cat-snout-group">
                  <path
                    d="M47 59 Q50 57.5 53 59 Q50 62.5 47 59 Z"
                    fill="#e11d48"
                  />
                  <path
                    d="M44 64.5 Q47 67.5 50 63.5 Q53 67.5 56 64.5"
                    stroke="#e11d48"
                    strokeWidth="2"
                    strokeLinecap="round"
                    fill="none"
                  />
                </g>

                <g className="cat-collar">
                  <path d="M29 82 Q50 89 71 82" stroke="#e11d48" strokeWidth="3.5" strokeLinecap="round" fill="none" />
                  <circle cx="50" cy="85.5" r="5" fill="#f59e0b" stroke="#b45309" strokeWidth="1.2" />
                  <circle cx="50" cy="86.5" r="1.2" fill="#78350f" />
                </g>

                <ellipse cx="36" cy="86" rx="6.5" ry="4.5" fill="#ffffff" stroke="#f43f5e" strokeWidth="1.8" />
                <ellipse cx="64" cy="86" rx="6.5" ry="4.5" fill="#ffffff" stroke="#f43f5e" strokeWidth="1.8" />
              </svg>
              <div className="pet-shadow" aria-hidden="true"></div>
            </div>
            <span className="pet-online-beacon" aria-hidden="true"></span>
          </button>
        </div>
      )}

      {isOpen && (
        <div className="lilly-chatbox-card" role="dialog" aria-modal="true" aria-label="Lilly Assistant Chatbox">
          <div className="chatbox-header">
            <div className="chatbox-header-title">
              <div className="mini-pet-icon" aria-hidden="true">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--gold)" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M5 10V5l4 3h6l4-3v5a7 7 0 0 1-14 0Z" />
                  <circle cx="9.5" cy="12" r="0.8" fill="var(--gold)" />
                  <circle cx="14.5" cy="12" r="0.8" fill="var(--gold)" />
                </svg>
                <span className="mini-pet-online-dot"></span>
              </div>
              <div className="chatbox-header-text">
                <div className="chatbox-title-row">
                  <h3 className="chatbox-name">Lilly</h3>
                  <span className="chatbox-badge">Q&amp;A + Edit Drafts</span>
                </div>
                <span className="chatbox-scope-tag">
                  {currentProject ? `Active: ${currentProject.name}` : `All Workspaces (${projects.length})`}
                </span>
              </div>
            </div>

            <div className="chatbox-header-actions">
              <button
                type="button"
                className="chatbox-action-btn"
                onClick={() => setIsOpen(false)}
                title="Minimize Lilly to corner"
                aria-label="Minimize Lilly"
              >
                _
              </button>
              <button
                type="button"
                className="chatbox-action-btn close"
                onClick={() => setIsOpen(false)}
                title="Close chatbox"
                aria-label="Close chatbox"
              >
                ✕
              </button>
            </div>
          </div>

          <div className="chatbox-body" ref={chatScrollRef}>
            <div className="chatbox-welcome-card">
              <div className="welcome-text">
                <p className="welcome-title">Hi! I&apos;m Lilly, your project assistant.</p>
                <p className="welcome-sub">
                  I read your project records to answer questions and prepare reviewable edits for Review. I never run code, execute tests, or change anything without your approval.
                </p>
              </div>
            </div>

            <div className="chatbox-chips-row">
              {quickPrompts.map(item => (
                <button
                  key={item.label}
                  type="button"
                  className="chat-chip"
                  onClick={() => handleQuickPrompt(item.prompt)}
                  disabled={busy}
                >
                  {item.label}
                </button>
              ))}
            </div>

            {!currentProject && projects.length > 0 && (
              <div className="chatbox-chips-row">
                {projects.slice(0, 6).map(proj => (
                  <button
                    key={proj.id}
                    type="button"
                    className="chat-chip"
                    onClick={() => {
                      setIsOpen(false)
                      onSelectProject?.(proj.id)
                    }}
                  >
                    Open {proj.name.split('·')[0].trim()}
                  </button>
                ))}
              </div>
            )}

            {messages.length === 0 ? (
              <div className="chatbox-empty-hint">
                <span>
                  {currentProject
                    ? `Ask "What is MyLog?", "What am I looking at?", any question about ${currentProject.name}, or ask me to draft a task/decision/blocker edit.`
                    : 'Ask "What is MyLog?", "What am I looking at?", or any question about your workspaces.'}
                </span>
              </div>
            ) : (
              messages.map((msg, i) => (
                <div
                  key={i}
                  className={`chat-message-row ${msg.role === 'user' ? 'is-user' : 'is-lilly'}`}
                >
                  {msg.role !== 'user' && (
                    <div className="lilly-msg-avatar" aria-hidden="true">
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="var(--gold)" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M5 10V5l4 3h6l4-3v5a7 7 0 0 1-14 0Z" />
                      </svg>
                    </div>
                  )}
                  <div className="chat-message-bubble">
                    <div className="chat-msg-meta">
                      <span className="msg-author">{msg.role === 'user' ? 'You' : 'Lilly'}</span>
                      {msg.timestamp && <span className="msg-time">{msg.timestamp}</span>}
                    </div>
                    <div className="msg-content prototype-preserve-lines">{msg.text}</div>
                  </div>
                </div>
              ))
            )}

            {hasPendingProposal && currentProject && (
              <div className="chatbox-proposal-card">
                <div className="proposal-card-header">
                  <span className="proposal-kicker">PENDING REVIEW IN INBOX</span>
                  <h4>{activeProposal?.summary || pendingProposals.at(-1)?.summary || 'Proposed Workspace State Update'}</h4>
                </div>

                <button type="button" className="btn btn-secondary" onClick={() => {
                  setIsOpen(false)
                  onOpenReview()
                }}>Open review</button>
              </div>
            )}

            {busy && (
              <div className="chat-message-row is-lilly">
                <div className="lilly-msg-avatar" aria-hidden="true">
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="var(--gold)" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M5 10V5l4 3h6l4-3v5a7 7 0 0 1-14 0Z" />
                  </svg>
                </div>
                <div className="chat-message-bubble is-thinking">
                  <span className="thinking-dot"></span>
                  <span className="thinking-text">Lilly is reading project records…</span>
                </div>
              </div>
            )}
          </div>

          <form onSubmit={handleFormSubmit} className="chatbox-footer">
            <textarea
              className="chatbox-input"
              placeholder={
                currentProject
                  ? `Ask about ${currentProject.name} or draft an edit…`
                  : 'Ask Lilly about any workspace…'
              }
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault()
                  handleFormSubmit()
                }
              }}
              rows={2}
              disabled={busy}
            />
            <div className="chatbox-footer-row">
              <span className="composer-hint">Answers Q&amp;A &amp; drafts reviewable edits only</span>
              <button
                type="submit"
                className="btn btn-primary btn-sm chatbox-send-btn"
                disabled={busy || !inputText.trim()}
              >
                <span>Send</span>
                <span aria-hidden="true">➤</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </aside>
  )
}
