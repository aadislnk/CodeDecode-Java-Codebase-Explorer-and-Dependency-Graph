import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { ChatInput } from '../components/chat/ChatInput.jsx'
import { ChatMessage } from '../components/chat/ChatMessage.jsx'
import { ConversationSidebar } from '../components/chat/ConversationSidebar.jsx'
import { ErrorBanner } from '../components/common/ErrorBanner.jsx'
import { RepositoryWorkspaceHeader } from '../components/explorer/RepositoryWorkspaceHeader.jsx'
import { useConversationChat } from '../hooks/useConversationChat.js'
import '../styles/explorer.css'
import '../styles/chat.css'

const CHAT_SIDEBAR_COLLAPSED_KEY = 'cd_chat_sidebar_collapsed'
const SIDEBAR_WIDTH = 230

const STATUS_LABELS = {
  queued: 'Queued for AI worker…',
  processing: 'Searching codebase and generating answer…',
  retry_wait: 'Waiting to retry answer generation…',
}

export function AiAssistantPage() {
  const { repositoryId, conversationId } = useParams()
  const navigate = useNavigate()
  const bottomRef = useRef(null)
  const layoutRef = useRef(null)
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(() => {
    try {
      return window.localStorage.getItem(CHAT_SIDEBAR_COLLAPSED_KEY) === 'true'
    } catch {
      return false
    }
  })

  const chat = useConversationChat(repositoryId, conversationId, navigate)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [chat.messages.length, chat.activeJob?.status])

  const handleOpenCitation = useCallback(
    (citation) => {
      const params = new URLSearchParams()
      if (citation.sourceFileId) {
        params.set('fileId', citation.sourceFileId)
        if (citation.startLine != null) {
          params.set('startLine', String(citation.startLine))
          params.set('endLine', String(citation.endLine ?? citation.startLine))
        }
      } else if (citation.classId) {
        params.set('classId', citation.classId)
      } else {
        return
      }
      navigate(`/repositories/${repositoryId}?${params.toString()}`)
    },
    [navigate, repositoryId]
  )

  const handleToggleSidebar = () => {
    const next = !isSidebarCollapsed
    setIsSidebarCollapsed(next)
    try {
      window.localStorage.setItem(CHAT_SIDEBAR_COLLAPSED_KEY, String(next))
    } catch {
      // ignore
    }
  }

  return (
    <div className="cd-chat-page">
      <RepositoryWorkspaceHeader
        repository={chat.repository}
        isLoading={chat.isLoadingSidebar && !chat.repository}
      />

      <ErrorBanner message={chat.messagesError || chat.submitError} />

      <div
        ref={layoutRef}
        className={`cd-chat-layout ${isSidebarCollapsed ? 'cd-chat-layout--sidebar-collapsed' : ''}`}
      >
        <aside
          id="cd-chat-sidebar"
          className={`cd-explorer-panel cd-chat-sidebar ${isSidebarCollapsed ? 'cd-chat-sidebar--collapsed' : ''}`}
          aria-hidden={isSidebarCollapsed}
        >
          <ConversationSidebar
            conversations={chat.conversations}
            activeConversationId={conversationId}
            isLoading={chat.isLoadingSidebar}
            isCreating={chat.isCreating}
            error={chat.sidebarError}
            onSelectConversation={chat.selectConversation}
            onCreateConversation={chat.createNewConversation}
            onToggleSidebar={handleToggleSidebar}
          />
        </aside>

        {!isSidebarCollapsed && (
          <div
            className="cd-chat-resizer"
            role="separator"
            aria-label="Resize conversation sidebar"
            aria-controls="cd-chat-main"
            tabIndex={0}
            style={{ left: `${SIDEBAR_WIDTH}px` }}
            onMouseDown={(e) => {
              e.preventDefault()
              // Sidebar has fixed width, just allow toggle via keyboard
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault()
                handleToggleSidebar()
              }
            }}
          />
        )}

        <section
          id="cd-chat-main"
          className="cd-explorer-panel cd-chat-main"
          aria-label="AI Assistant chat"
        >
          <div className="cd-explorer-panel__header">
            <div className="cd-chat-header__left">
              {isSidebarCollapsed && (
                <button
                  type="button"
                  className="cd-chat-expand-btn"
                  aria-label="Show conversations"
                  onClick={handleToggleSidebar}
                >
                  <span aria-hidden="true">▸</span>
                  <span className="cd-sr-only">Show conversations</span>
                </button>
              )}
              <h2 className="cd-explorer-panel__title">
                {chat.activeConversation?.title || 'AI Codebase Assistant'}
              </h2>
            </div>
            {chat.messages.length > 0 ? (
              <span className="cd-repo-card__url">{chat.messages.length} messages</span>
            ) : null}
          </div>

          <div className="cd-chat-messages">
            {chat.isLoadingMessages ? (
              <div className="cd-chat-empty">Loading conversation…</div>
            ) : chat.messages.length === 0 && !chat.activeJob ? (
              <div className="cd-chat-empty">
                <strong>Ask about this repository</strong>
                <span>
                  Questions are answered using indexed Java classes, methods, and semantic code
                  search, with clickable citations back to exact source lines.
                </span>
              </div>
            ) : (
              <>
                {chat.messages.map((msg) => (
                  <ChatMessage
                    key={msg.id}
                    message={msg}
                    onOpenCitation={handleOpenCitation}
                  />
                ))}

                {chat.isGenerating && chat.activeJob ? (
                  <div className="cd-chat-status cd-chat-status--pending" role="status">
                    <span>
                      <span className="cd-chat-status__dot" aria-hidden="true" />
                      {STATUS_LABELS[chat.activeJob.status] || 'Generating answer…'}
                    </span>
                  </div>
                ) : null}

                {chat.activeJob &&
                (chat.activeJob.status === 'failed' || chat.activeJob.status === 'cancelled') ? (
                  <div className="cd-chat-status cd-chat-status--failed" role="alert">
                    <span>{chat.activeJob.error}</span>
                    {chat.activeJob.status === 'failed' ? (
                      <button
                        type="button"
                        className="cd-btn cd-btn--ghost cd-btn--sm"
                        onClick={chat.retryFailedJob}
                      >
                        Retry
                      </button>
                    ) : null}
                  </div>
                ) : null}
              </>
            )}
            <div ref={bottomRef} />
          </div>

          <ChatInput
            disabled={chat.isLoadingMessages}
            isSubmitting={chat.isSubmitting}
            isGenerating={chat.isGenerating}
            onSubmit={chat.sendQuestion}
          />
        </section>
      </div>
    </div>
  )
}
