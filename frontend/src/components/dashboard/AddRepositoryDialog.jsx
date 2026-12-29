import { useCallback, useEffect, useState } from 'react'
import { ApiClientError } from '../../api/client.js'
import { validateGitHubRepositoryUrl } from '../../utils/validation.js'
import { Button } from '../common/Button.jsx'
import { ErrorBanner } from '../common/ErrorBanner.jsx'
import { FormField } from '../common/FormField.jsx'

export function AddRepositoryDialog({ isOpen, onClose, onAdd }) {
  const [repositoryUrl, setRepositoryUrl] = useState('')
  const [startIndexing, setStartIndexing] = useState(true)
  const [fieldError, setFieldError] = useState('')
  const [submitError, setSubmitError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  const handleClose = useCallback(() => {
    if (isSubmitting) {
      return
    }
    setRepositoryUrl('')
    setFieldError('')
    setSubmitError('')
    onClose()
  }, [isSubmitting, onClose])

  useEffect(() => {
    if (!isOpen) {
      return
    }
    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        handleClose()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [isOpen, handleClose])

  if (!isOpen) {
    return null
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setSubmitError('')

    const validationError = validateGitHubRepositoryUrl(repositoryUrl)
    setFieldError(validationError || '')
    if (validationError) {
      return
    }

    setIsSubmitting(true)
    try {
      await onAdd(repositoryUrl, { startIndexing })
      setRepositoryUrl('')
      setFieldError('')
      onClose()
    } catch (error) {
      if (error instanceof ApiClientError) {
        const apiFields = error.getFieldErrors()
        if (apiFields.repositoryUrl) {
          setFieldError(apiFields.repositoryUrl)
        }
        setSubmitError(error.message)
      } else {
        setSubmitError('Unable to add repository right now. Please try again.')
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div
      className="cd-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-repo-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          handleClose()
        }
      }}
    >
      <div className="cd-modal">
        <h2 id="add-repo-title" className="cd-modal__title">
          Add public GitHub repository
        </h2>
        <p className="cd-modal__description">
          CodeDecode verifies public visibility via GitHub before adding the repository.
        </p>

        <form className="cd-auth-form" onSubmit={handleSubmit} noValidate>
          <ErrorBanner message={submitError} />
          <FormField
            id="add-repo-url"
            label="GitHub repository URL"
            type="url"
            value={repositoryUrl}
            onChange={(e) => setRepositoryUrl(e.target.value)}
            placeholder="https://github.com/spring-projects/spring-petclinic"
            error={fieldError}
            disabled={isSubmitting}
          />
          <label className="cd-modal__checkbox">
            <input
              type="checkbox"
              checked={startIndexing}
              onChange={(e) => setStartIndexing(e.target.checked)}
              disabled={isSubmitting}
            />
            <span>Queue initial indexing job immediately</span>
          </label>
          <div className="cd-modal__actions">
            <Button variant="ghost" onClick={handleClose} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={isSubmitting}>
              {isSubmitting ? 'Adding...' : 'Add repository'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  )
}
