import { useCallback, useEffect, useRef, useState } from 'react'
import { getRepositoryStructure } from '../api/explorer.js'
import { getRepository } from '../api/repositories.js'
import { getSemanticSearchResult, submitSemanticSearch } from '../api/search.js'

const POLL_INTERVAL_MS = 1200
const MAX_CONSECUTIVE_POLL_ERRORS = 5
const ACTIVE_STATUSES = new Set(['queued', 'processing', 'retry_wait'])

function normalizeStatus(status) {
  return typeof status === 'string' ? status.toLowerCase() : 'queued'
}

export function useSemanticSearch(repositoryId) {
  const [repository, setRepository] = useState(null)
  const [structure, setStructure] = useState(null)
  const [isLoadingMeta, setIsLoadingMeta] = useState(true)
  const [metaError, setMetaError] = useState('')

  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState('')
  const [searchJob, setSearchJob] = useState(null)

  const pollTimerRef = useRef(null)
  const pollAbortRef = useRef(null)
  const pollTokenRef = useRef(0)

  const stopPolling = useCallback(() => {
    pollTokenRef.current += 1
    if (pollTimerRef.current !== null) {
      window.clearTimeout(pollTimerRef.current)
      pollTimerRef.current = null
    }
    if (pollAbortRef.current) {
      pollAbortRef.current.abort()
      pollAbortRef.current = null
    }
  }, [])

  useEffect(() => {
    return () => {
      stopPolling()
    }
  }, [stopPolling])

  useEffect(() => {
    stopPolling()
    setSearchJob(null)
    setSubmitError('')

    const controller = new AbortController()
    setIsLoadingMeta(true)
    setMetaError('')

    Promise.all([
      getRepository(repositoryId, { signal: controller.signal }),
      getRepositoryStructure(repositoryId, { signal: controller.signal }),
    ])
      .then(([repoData, structureData]) => {
        setRepository(repoData)
        setStructure(structureData)
      })
      .catch((err) => {
        if (err?.name !== 'AbortError') {
          setMetaError(err?.message || 'Failed to load repository metadata.')
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setIsLoadingMeta(false)
        }
      })

    return () => controller.abort()
  }, [repositoryId, stopPolling])

  const startPolling = useCallback(
    (initialJob) => {
      stopPolling()
      const token = pollTokenRef.current
      let consecutiveErrors = 0

      setSearchJob({
        ...initialJob,
        status: normalizeStatus(initialJob.status),
      })

      if (!ACTIVE_STATUSES.has(normalizeStatus(initialJob.status))) {
        return
      }

      const scheduleNext = () => {
        if (pollTokenRef.current !== token) {
          return
        }
        pollTimerRef.current = window.setTimeout(runPoll, POLL_INTERVAL_MS)
      }

      const runPoll = async () => {
        if (pollTokenRef.current !== token) {
          return
        }
        const controller = new AbortController()
        pollAbortRef.current = controller

        try {
          const updated = await getSemanticSearchResult(repositoryId, initialJob.searchId, {
            signal: controller.signal,
          })
          if (pollTokenRef.current !== token) {
            return
          }
          consecutiveErrors = 0
          const status = normalizeStatus(updated.status)
          setSearchJob({
            ...updated,
            status,
          })

          if (ACTIVE_STATUSES.has(status)) {
            scheduleNext()
          }
        } catch (err) {
          if (err?.name === 'AbortError' || pollTokenRef.current !== token) {
            return
          }
          consecutiveErrors += 1
          if (consecutiveErrors >= MAX_CONSECUTIVE_POLL_ERRORS) {
            setSearchJob((prev) =>
              prev
                ? {
                    ...prev,
                    status: 'failed',
                    error: err.message || 'Lost connection while polling search status.',
                  }
                : null
            )
            return
          }
          scheduleNext()
        }
      }

      scheduleNext()
    },
    [repositoryId, stopPolling]
  )

  const runSearch = useCallback(
    async (params) => {
      const trimmedQuery = (params.query || '').trim()
      if (!trimmedQuery) {
        return false
      }

      stopPolling()
      setIsSubmitting(true)
      setSubmitError('')

      try {
        const accepted = await submitSemanticSearch(repositoryId, {
          ...params,
          query: trimmedQuery,
        })
        startPolling(accepted)
        return true
      } catch (err) {
        setSubmitError(err?.message || 'Failed to submit semantic search.')
        return false
      } finally {
        setIsSubmitting(false)
      }
    },
    [repositoryId, stopPolling, startPolling]
  )

  const isPolling = Boolean(searchJob && ACTIVE_STATUSES.has(searchJob.status))

  return {
    repository,
    structure,
    isLoadingMeta,
    metaError,
    isSubmitting,
    submitError,
    searchJob,
    isPolling,
    runSearch,
  }
}
