import { useState, useEffect, useRef } from 'react'

export default function LillyPetAssistant({
  currentProject,
  projects,
  onSelectProject,
  isAnalyzing,
  handleSendUpdate,
  activeProposal,
  onOpenReview,
  isSidebarCollapsed,
}) {
  const [isOpen, setIsOpen] = useState(false)
  const [bubbleVisible, setBubbleVisible] = useState(true)
  const [inputText, setInputText] = useState('')
  const [bubbleText, setBubbleText] = useState('Hi, I am Lilly, your assistant!')
  const chatScrollRef = useRef(null)

  // Scroll to bottom when messages update or chat is opened
  useEffect(() => {
    if (isOpen && chatScrollRef.current) {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight
    }
  }, [isOpen, currentProject?.chat_messages, isAnalyzing, activeProposal])

  const pendingProposals = (currentProject?.update_proposals || []).filter(item => item.status === 'pending')
  const hasPendingProposal = Boolean(activeProposal || pendingProposals.length > 0)

  // Context-aware dynamic bubble greeting
  useEffect(() => {
    if (currentProject?.isPrototype) setBubbleVisible(false)
    if (hasPendingProposal) {
      setBubbleText(`✨ Drafted ${pendingProposals.length || 1} update proposal(s) for ${currentProject?.name || 'your workspace'}! Click to review.`)
      setBubbleVisible(true)
    } else if (currentProject) {
      if (currentProject.blockers && currentProject.blockers.length > 0) {
        setBubbleText(`Hi, I am Lilly! You have ${currentProject.blockers.length} active blocker. Need help?`)
      } else {
        setBubbleText(`Hi, I am Lilly, your assistant for ${currentProject.name}!`)
      }
    } else {
      setBubbleText('Hi, I am Lilly, your assistant!')
    }
  }, [currentProject?.id, currentProject?.name, currentProject?.blockers?.length, activeProposal, pendingProposals.length])

  async function handleFormSubmit(e) {
    if (e) e.preventDefault()
    const trimmed = inputText.trim()
    if (!trimmed || isAnalyzing) return
    if (await handleSendUpdate(trimmed)) setInputText('')
  }

  function handleQuickPrompt(promptText) {
    if (isAnalyzing) return
    handleSendUpdate(promptText)
  }

  const messages = currentProject?.chat_messages || []

  return (
    <aside className={`lilly-companion-container ${currentProject?.isPrototype && !isOpen ? 'sample-resting' : ''} ${isSidebarCollapsed ? 'sample-compact' : ''}`} aria-label="Lilly AI Companion">
      {/* 1. Collapsed State: Animated Pet + Speech Bubble */}
      {!isOpen && (
        <div className="lilly-pet-wrapper">
          {/* Conversation Bubble */}
          {bubbleVisible && (
            <div
              className="lilly-speech-bubble"
              onClick={() => setIsOpen(true)}
              role="button"
              tabIndex={0}
              title="Click to open Lilly AI Chat"
            >
              <div className="bubble-content">
                <span className="bubble-sparkle" aria-hidden="true">✨</span>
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

          {/* Animated Pet Mascot */}
          <button
            type="button"
            className="lilly-pet-avatar-btn"
            onClick={() => {
              setIsOpen(true)
              setBubbleVisible(false)
            }}
            title="Click to chat with Lilly"
            aria-label="Open Lilly AI chatbox"
          >
            <div className="pet-mascot-animation">
              {/* Cat Character SVG with Large Perked Ears, Whiskers, and Synchronized Ears & Nose */}
              <svg
                className="pet-svg cat-svg"
                viewBox="0 0 100 100"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
              >
                {/* 1. Large Perked Cat Ears (Animated in Sync) */}
                <g className="cat-ear-group left-ear-group">
                  {/* Outer Left Ear - Tall & Alert */}
                  <path
                    className="cat-ear-outer"
                    d="M17 48 C10 16, 26 4, 43 26 Z"
                    fill="#fb7185"
                    stroke="#e11d48"
                    strokeWidth="2.5"
                    strokeLinejoin="round"
                  />
                  {/* Inner Left Ear */}
                  <path
                    className="cat-ear-inner"
                    d="M22 43 C17 21, 29 12, 39 27 Z"
                    fill="#ffe4e8"
                  />
                  {/* Fluffy Ear Tuft Accent */}
                  <path
                    d="M26 34 Q31 28 34 33"
                    stroke="#fda4af"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    fill="none"
                  />
                </g>

                <g className="cat-ear-group right-ear-group">
                  {/* Outer Right Ear - Tall & Alert */}
                  <path
                    className="cat-ear-outer"
                    d="M83 48 C90 16, 74 4, 57 26 Z"
                    fill="#fb7185"
                    stroke="#e11d48"
                    strokeWidth="2.5"
                    strokeLinejoin="round"
                  />
                  {/* Inner Right Ear */}
                  <path
                    className="cat-ear-inner"
                    d="M78 43 C83 21, 71 12, 61 27 Z"
                    fill="#ffe4e8"
                  />
                  {/* Fluffy Ear Tuft Accent */}
                  <path
                    d="M74 34 Q69 28 66 33"
                    stroke="#fda4af"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    fill="none"
                  />
                </g>

                {/* 2. Cat Head & Chubby Cheeks */}
                <ellipse cx="50" cy="59" rx="36" ry="29" fill="#ffffff" stroke="#f43f5e" strokeWidth="2.5" />
                <ellipse cx="50" cy="67" rx="22" ry="16" fill="#fff1f3" />

                {/* Rosy Kitten Cheeks */}
                <ellipse cx="26" cy="63" rx="5.5" ry="3.5" fill="#fda4af" opacity="0.8" />
                <ellipse cx="74" cy="63" rx="5.5" ry="3.5" fill="#fda4af" opacity="0.8" />

                {/* 3. Cat Whiskers */}
                <g className="cat-whiskers">
                  {/* Left Whiskers */}
                  <path d="M12 59 Q23 61 31 62" stroke="#fda4af" strokeWidth="1.8" strokeLinecap="round" />
                  <path d="M10 65 Q22 65 31 64" stroke="#fda4af" strokeWidth="1.8" strokeLinecap="round" />
                  <path d="M13 71 Q23 69 32 67" stroke="#fda4af" strokeWidth="1.8" strokeLinecap="round" />
                  {/* Right Whiskers */}
                  <path d="M88 59 Q77 61 69 62" stroke="#fda4af" strokeWidth="1.8" strokeLinecap="round" />
                  <path d="M90 65 Q78 65 69 64" stroke="#fda4af" strokeWidth="1.8" strokeLinecap="round" />
                  <path d="M87 71 Q77 69 68 67" stroke="#fda4af" strokeWidth="1.8" strokeLinecap="round" />
                </g>

                {/* 4. Anime Cat Eyes with Sparkling Highlights */}
                <g className="pet-eyes">
                  <ellipse className="pet-eye" cx="36" cy="52" rx="5" ry="6.8" fill="#1e1b4b" />
                  <ellipse className="pet-eye" cx="64" cy="52" rx="5" ry="6.8" fill="#1e1b4b" />
                  {/* Primary Eye Highlights */}
                  <circle cx="34" cy="49.5" r="2.2" fill="#ffffff" />
                  <circle cx="62" cy="49.5" r="2.2" fill="#ffffff" />
                  {/* Secondary Sparkle */}
                  <circle cx="38" cy="54.5" r="1.2" fill="#ffffff" />
                  <circle cx="66" cy="54.5" r="1.2" fill="#ffffff" />
                </g>

                {/* 5. Cat Snout & Nose (Moves in Sync with Ears) */}
                <g className="cat-snout-group">
                  {/* Triangular Kitten Nose */}
                  <path
                    d="M47 59 Q50 57.5 53 59 Q50 62.5 47 59 Z"
                    fill="#e11d48"
                  />
                  {/* Kitten ω Mouth */}
                  <path
                    d="M44 64.5 Q47 67.5 50 63.5 Q53 67.5 56 64.5"
                    stroke="#e11d48"
                    strokeWidth="2"
                    strokeLinecap="round"
                    fill="none"
                  />
                </g>

                {/* 6. Collar & Golden Cat Bell */}
                <g className="cat-collar">
                  <path d="M29 82 Q50 89 71 82" stroke="#e11d48" strokeWidth="3.5" strokeLinecap="round" fill="none" />
                  {/* Golden Bell */}
                  <circle cx="50" cy="85.5" r="5" fill="#f59e0b" stroke="#b45309" strokeWidth="1.2" />
                  <circle cx="50" cy="86.5" r="1.2" fill="#78350f" />
                </g>

                {/* 7. Cute Paws */}
                <ellipse cx="36" cy="86" rx="6.5" ry="4.5" fill="#ffffff" stroke="#f43f5e" strokeWidth="1.8" />
                <ellipse cx="64" cy="86" rx="6.5" ry="4.5" fill="#ffffff" stroke="#f43f5e" strokeWidth="1.8" />
              </svg>
              <div className="pet-shadow" aria-hidden="true"></div>
            </div>
            <span className="pet-online-beacon" aria-hidden="true"></span>
          </button>
        </div>
      )}

      {/* 2. Expanded State: Full Interactive Chatbox Window */}
      {isOpen && (
        <div className="lilly-chatbox-card" role="dialog" aria-modal="true" aria-label="Lilly Assistant Chatbox">
          {/* Chatbox Header */}
          <div className="chatbox-header">
            <div className="chatbox-header-title">
              <div className="mini-pet-icon">
                <span className="mini-pet-emoji">🐱</span>
                <span className="mini-pet-online-dot"></span>
              </div>
              <div className="chatbox-header-text">
                <div className="chatbox-title-row">
                  <h3 className="chatbox-name">Lilly</h3>
                  <span className="chatbox-badge">AI Product Companion</span>
                </div>
                <span className="chatbox-scope-tag">
                  {currentProject ? `Scoped to: ${currentProject.name}` : 'General Workspace Assistant'}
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

          {/* Chat Messages Transcript Area */}
          <div className="chatbox-body" ref={chatScrollRef}>
            {/* Greeting Card */}
            <div className="chatbox-welcome-card">
              <div className="welcome-avatar">🐱</div>
              <div className="welcome-text">
                <p className="welcome-title">Hi! I&apos;m Lilly, your product assistant.</p>
                <p className="welcome-sub">
                  Tell me what you built, decided, or got stuck on. I draft reviewable proposals—nothing changes until you approve in Review.
                </p>
              </div>
            </div>

            {/* Quick Action Suggestion Chips */}
            {currentProject && (
              <div className="chatbox-chips-row">
                <button
                  type="button"
                  className="chat-chip"
                  onClick={() => handleQuickPrompt('Finished implementing CSV import validation row numbers.')}
                >
                  🚀 Draft task progress
                </button>
                <button
                  type="button"
                  className="chat-chip"
                  onClick={() => handleQuickPrompt('Decided to reject CSV files larger than 2 MB on initial release.')}
                >
                  ⚖️ Draft ADR decision
                </button>
                <button
                  type="button"
                  className="chat-chip"
                  onClick={() => handleQuickPrompt('Blocked on conflicting date format validation errors.')}
                >
                  ⚠️ Flag a blocker
                </button>
              </div>
            )}

            {/* Messages Scroll List */}
            {messages.length === 0 ? (
              <div className="chatbox-empty-hint">
                <span>No conversation logged yet for this workspace. Type below to begin!</span>
              </div>
            ) : (
              messages.map((msg, i) => (
                <div
                  key={i}
                  className={`chat-message-row ${msg.role === 'user' ? 'is-user' : 'is-lilly'}`}
                >
                  {msg.role !== 'user' && (
                    <div className="lilly-msg-avatar" aria-hidden="true">
                      🐱
                    </div>
                  )}
                  <div className="chat-message-bubble">
                    <div className="chat-msg-meta">
                      <span className="msg-author">{msg.role === 'user' ? 'You' : 'Lilly'}</span>
                      {msg.timestamp && <span className="msg-time">{msg.timestamp}</span>}
                    </div>
                    <div className="msg-content">{msg.text}</div>
                  </div>
                </div>
              ))
            )}

            {/* Active AI Proposal Card inside Chatbox */}
            {hasPendingProposal && (
              <div className="chatbox-proposal-card">
                <div className="proposal-card-header">
                  <span className="proposal-kicker">✨ PENDING REVIEW IN INBOX</span>
                  <h4>{activeProposal?.summary || pendingProposals.at(-1)?.summary || 'Proposed Workspace State Update'}</h4>
                </div>

                <button type="button" className="btn btn-secondary" onClick={() => {
                  setIsOpen(false)
                  onOpenReview()
                }}>Open review</button>
              </div>
            )}

            {/* Analyzing Indicator */}
            {isAnalyzing && (
              <div className="chat-message-row is-lilly">
                <div className="lilly-msg-avatar" aria-hidden="true">
                  🌸
                </div>
                <div className="chat-message-bubble is-thinking">
                  <span className="thinking-dot"></span>
                  <span className="thinking-text">Lilly is thinking & organizing changes…</span>
                </div>
              </div>
            )}
          </div>

          {/* Chat Composer Input */}
          <form onSubmit={handleFormSubmit} className="chatbox-footer">
            <textarea
              className="chatbox-input"
              placeholder={
                currentProject
                  ? `Message Lilly about ${currentProject.name}…`
                  : 'Message Lilly…'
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
              disabled={isAnalyzing || !currentProject}
            />
            <div className="chatbox-footer-row">
              <span className="composer-hint">Shift + Enter for new line</span>
              <button
                type="submit"
                className="btn btn-primary btn-sm chatbox-send-btn"
                disabled={isAnalyzing || !inputText.trim() || !currentProject}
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
