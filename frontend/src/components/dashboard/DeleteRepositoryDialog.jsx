import { useEffect, useState } from 'react'
import { ApiClientError } from '../../api/client.js'
import { Button } from '../common/Button.jsx'
import { ErrorBanner } from '../common/ErrorBanner.jsx'

export function DeleteRepositoryDialog({ repository, onClose, onConfirm }) {
  const [error, setError] = useState('')
  const [isDeleting, setIsDeleting] = useState(false)

  useEffect(() => {
    if (!repository) {
      return
    }
    const onKeyDown = (event) => {
      if (event.key === 'Escape' && !isDeleting) {
        onClose()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [repository, isDeleting, onClose])

  if (!repository) {
    return null
  }

  async function handleConfirm() {
    setError('')
    setIsDeleting(true)
    try {
      await onConfirm(repository.id)
      onClose()
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to delete repository.')
    } finally {
      setIsDeleting(false)
    }
  }

  return (
    <div
      className="cd-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-repo-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isDeleting) {
          onClose()
        }
      }}
    >
      <div className="cd-modal">
        <h2 id="delete-repo-title" className="cd-modal__title">
          Delete repository
        </h2>
        <p className="cd-modal__description">
          Are you sure you want to remove{' '}
          <span className="cd-repo-card__mono">{repository.fullName}</span>? Indexed classes,
          chunks, embeddings, and conversations for this repository will be permanently deleted.
        </p>
        <ErrorBanner message={error} />
        <div className="cd-modal__actions">
          <Button variant="ghost" onClick={onClose} disabled={isDeleting}>
            Cancel
          </Button>
          <button
            type="button"
            className="cd-btn cd-btn--danger"
            disabled={isDeleting}
            onClick={handleConfirm}
          >
            {isDeleting ? 'Deleting...' : 'Delete repository'}
          </button>
        </div>
      </div>
    </div>
  )
}
