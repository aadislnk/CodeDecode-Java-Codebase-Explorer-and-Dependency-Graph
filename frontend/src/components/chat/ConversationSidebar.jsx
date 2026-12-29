import { formatDateTime } from '../../utils/formatters.js'
import { ErrorBanner } from '../common/ErrorBanner.jsx'

export function ConversationSidebar({
  conversations,
  activeConversationId,
  isLoading,
  isCreating,
  error,
  onSelectConversation,
  onCreateConversation,
  onToggleSidebar,
}) {
  return (
    <aside className="cd-explorer-panel cd-chat-sidebar" aria-label="Conversations">
      <div className="cd-explorer-panel__header">
        <div className="cd-chat-sidebar-header__left">
          <button
            type="button"
            className="cd-chat-collapse-btn"
            aria-label="Collapse conversation history"
            onClick={onToggleSidebar}
            title="Collapse conversation history"
          >
            <span aria-hidden="true">«</span>
            <span className="cd-sr-only">Collapse conversation history</span>
          </button>
          <h2 className="cd-explorer-panel__title">Conversations</h2>
        </div>
        <button
          type="button"
          className="cd-btn cd-btn--primary cd-btn--sm"
          disabled={isCreating}
          onClick={() => onCreateConversation()}
        >
          {isCreating ? 'Creating…' : '+ New'}
        </button>
      </div>

      <div className="cd-chat-sidebar__body">
        <ErrorBanner message={error} />

        {isLoading ? (
          <div className="cd-chat-sidebar__empty">Loading conversations…</div>
        ) : conversations.length === 0 ? (
          <div className="cd-chat-sidebar__empty">
            No conversations yet. Start one with "+ New" or ask a question below.
          </div>
        ) : (
          <ul className="cd-conv-list">
            {conversations.map((conv) => {
              const isActive = conv.id === activeConversationId
              return (
                <li key={conv.id}>
                  <button
                    type="button"
                    className={`cd-conv-item ${isActive ? 'cd-conv-item--active' : ''}`}
                    onClick={() => onSelectConversation(conv.id)}
                  >
                    <span className="cd-conv-item__title">
                      {conv.title || 'Untitled conversation'}
                    </span>
                    <span className="cd-conv-item__meta">
                      {formatDateTime(conv.updatedAt || conv.createdAt)}
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </aside>
  )
}
