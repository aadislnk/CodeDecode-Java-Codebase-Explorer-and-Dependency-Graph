import { formatDateTime } from '../../utils/formatters.js'
import { CitationList } from './CitationList.jsx'
import { MarkdownRenderer } from './MarkdownRenderer.jsx'

export function ChatMessage({ message, onOpenCitation }) {
  const role = String(message.role || '').toLowerCase()
  const isUser = role === 'user'
  const citations = Array.isArray(message.citations) ? message.citations : []

  return (
    <article
      className={`cd-chat-msg ${isUser ? 'cd-chat-msg--user' : 'cd-chat-msg--assistant'}`}
    >
      <header className="cd-chat-msg__header">
        <span className="cd-chat-msg__role">{isUser ? 'You' : 'CodeDecode AI'}</span>
        {message.createdAt ? (
          <time className="cd-chat-msg__time" dateTime={message.createdAt}>
            {formatDateTime(message.createdAt)}
          </time>
        ) : null}
      </header>

      <div className="cd-chat-msg__body">
        {isUser ? (
          <p className="cd-chat-msg__user-text">{message.content}</p>
        ) : (
          <MarkdownRenderer content={message.content} />
        )}
      </div>

      {!isUser ? (
        citations.length > 0 ? (
          <CitationList citations={citations} onOpenCitation={onOpenCitation} />
        ) : (
          <div className="cd-chat-msg__no-citations">
            No indexed code citations were matched for this answer.
          </div>
        )
      ) : null}
    </article>
  )
}
