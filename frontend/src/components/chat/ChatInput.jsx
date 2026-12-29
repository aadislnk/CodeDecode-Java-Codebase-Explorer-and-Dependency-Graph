import { useState } from 'react'

export function ChatInput({ disabled, isSubmitting, isGenerating, onSubmit }) {
  const [text, setText] = useState('')

  const trimmed = text.trim()
  const canSubmit = Boolean(trimmed) && !disabled && !isSubmitting && !isGenerating

  const submitCurrent = async () => {
    if (!canSubmit) {
      return
    }
    const question = text
    setText('')
    const ok = await onSubmit(question)
    if (!ok) {
      setText(question)
    }
  }

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent?.isComposing) {
      e.preventDefault()
      submitCurrent()
    }
  }

  const handleFormSubmit = (e) => {
    e.preventDefault()
    submitCurrent()
  }

  return (
    <form className="cd-chat-input" onSubmit={handleFormSubmit}>
      <textarea
        className="cd-chat-input__textarea"
        rows={3}
        maxLength={4000}
        placeholder="Ask a question about classes, dependencies, or behavior in this repository… (Enter to send, Shift+Enter for new line)"
        value={text}
        disabled={disabled || isSubmitting}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={handleKeyDown}
      />
      <div className="cd-chat-input__footer">
        <span className="cd-chat-input__hint">
          {isGenerating
            ? 'Generating answer…'
            : `${text.length}/4000 · Enter to send, Shift+Enter for newline`}
        </span>
        <button
          type="submit"
          className="cd-btn cd-btn--primary cd-btn--sm"
          disabled={!canSubmit}
        >
          {isSubmitting ? 'Sending…' : 'Send'}
        </button>
      </div>
    </form>
  )
}
