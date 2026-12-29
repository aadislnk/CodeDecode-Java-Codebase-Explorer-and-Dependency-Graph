import { useCallback, useEffect, useRef, useState } from 'react'
import {
  createConversation,
  getConversation,
  listConversations,
  submitQuestion,
} from '../api/conversations.js'
import { getJob, retryIndexingJob } from '../api/jobs.js'
import { getRepository } from '../api/repositories.js'

const POLL_INTERVAL_MS = 1500
const MAX_CONSECUTIVE_POLL_ERRORS = 5
const ACTIVE_STATUSES = new Set(['queued', 'processing', 'retry_wait'])

function normalizeStatus(status) {
  return typeof status === 'string' ? status.toLowerCase() : 'queued'
}

function mergeMessages(existing, incoming) {
  const byId = new Map()
  for (const msg of existing) {
    byId.set(msg.id, msg)
  }
  for (const msg of incoming) {
    byId.set(msg.id, msg)
  }
  return Array.from(byId.values()).sort((a, b) => a.messageIndex - b.messageIndex)
}

export function useConversationChat(repositoryId, routeConversationId, navigate) {
  const [repository, setRepository] = useState(null)
  const [conversations, setConversations] = useState([])
  const [isLoadingSidebar, setIsLoadingSidebar] = useState(true)
  const [sidebarError, setSidebarError] = useState('')

  const [activeConversation, setActiveConversation] = useState(null)
  const [messages, setMessages] = useState([])
  const [isLoadingMessages, setIsLoadingMessages] = useState(false)
  const [messagesError, setMessagesError] = useState('')

  const [isCreating, setIsCreating] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState('')

  const [activeJob, setActiveJob] = useState(null)

  const pollTimerRef = useRef(null)
  const pollAbortRef = useRef(null)
  const pollTokenRef = useRef(0)
  const justCreatedConvIdRef = useRef(null)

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

  const startPollingJob = useCallback(
    (jobId, conversationId, initialStatus = 'queued') => {
      stopPolling()
      const token = pollTokenRef.current
      let consecutiveErrors = 0

      setActiveJob({
        id: jobId,
        conversationId,
        status: normalizeStatus(initialStatus),
        error: '',
      })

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
          const job = await getJob(jobId, { signal: controller.signal })
          if (pollTokenRef.current !== token) {
            return
          }
          consecutiveErrors = 0
          const status = normalizeStatus(job.status)

          if (ACTIVE_STATUSES.has(status)) {
            setActiveJob({
              id: job.id,
              conversationId,
              status,
              error: '',
            })
            scheduleNext()
            return
          }

          if (status === 'succeeded') {
            try {
              const detail = await getConversation(conversationId, { signal: controller.signal })
              if (pollTokenRef.current !== token) {
                return
              }
              setActiveConversation(detail)
              setMessages(detail.messages || [])
              setActiveJob(null)
            } catch (fetchErr) {
              if (fetchErr?.name === 'AbortError' || pollTokenRef.current !== token) {
                return
              }
              setActiveJob({
                id: job.id,
                conversationId,
                status: 'failed',
                error: fetchErr.message || 'Answer finished, but failed to load messages.',
              })
            }
            return
          }

          setActiveJob({
            id: job.id,
            conversationId,
            status,
            error:
              job.lastError ||
              (status === 'cancelled'
                ? 'Answer generation was cancelled.'
                : 'Answer generation failed.'),
          })
        } catch (err) {
          if (err?.name === 'AbortError' || pollTokenRef.current !== token) {
            return
          }
          consecutiveErrors += 1
          if (consecutiveErrors >= MAX_CONSECUTIVE_POLL_ERRORS) {
            setActiveJob({
              id: jobId,
              conversationId,
              status: 'failed',
              error: err.message || 'Lost connection while waiting for answer.',
            })
            return
          }
          scheduleNext()
        }
      }

      scheduleNext()
    },
    [stopPolling]
  )

  useEffect(() => {
    const controller = new AbortController()
    setIsLoadingSidebar(true)
    setSidebarError('')

    Promise.all([
      getRepository(repositoryId, { signal: controller.signal }),
      listConversations(repositoryId, { signal: controller.signal }),
    ])
      .then(([repoData, listData]) => {
        setRepository(repoData)
        const items = Array.isArray(listData) ? listData : []
        setConversations(items)

        if (!routeConversationId && items.length > 0) {
          navigate(`/repositories/${repositoryId}/chat/${items[0].id}`, { replace: true })
        }
      })
      .catch((err) => {
        if (err?.name !== 'AbortError') {
          setSidebarError(err.message || 'Failed to load conversations.')
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setIsLoadingSidebar(false)
        }
      })

    return () => controller.abort()
  }, [repositoryId, routeConversationId, navigate])

  useEffect(() => {
    if (routeConversationId && justCreatedConvIdRef.current === routeConversationId) {
      justCreatedConvIdRef.current = null
      return
    }

    stopPolling()
    setActiveJob(null)
    setSubmitError('')

    if (!routeConversationId) {
      setActiveConversation(null)
      setMessages([])
      setMessagesError('')
      setIsLoadingMessages(false)
      return
    }

    const controller = new AbortController()
    setIsLoadingMessages(true)
    setMessagesError('')

    getConversation(routeConversationId, { signal: controller.signal })
      .then((detail) => {
        setActiveConversation(detail)
        setMessages(detail.messages || [])
      })
      .catch((err) => {
        if (err?.name !== 'AbortError') {
          setMessagesError(err.message || 'Failed to load conversation.')
          setActiveConversation(null)
          setMessages([])
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setIsLoadingMessages(false)
        }
      })

    return () => controller.abort()
  }, [routeConversationId, stopPolling])

  const createNewConversation = useCallback(
    async (title) => {
      if (isCreating) {
        return null
      }
      setIsCreating(true)
      setSidebarError('')
      try {
        const created = await createConversation(repositoryId, { title })
        setConversations((prev) => [created, ...prev.filter((c) => c.id !== created.id)])
        navigate(`/repositories/${repositoryId}/chat/${created.id}`)
        return created
      } catch (err) {
        setSidebarError(err.message || 'Failed to create conversation.')
        return null
      } finally {
        setIsCreating(false)
      }
    },
    [repositoryId, isCreating, navigate]
  )

  const selectConversation = useCallback(
    (conversationId) => {
      if (conversationId === routeConversationId) {
        return
      }
      navigate(`/repositories/${repositoryId}/chat/${conversationId}`)
    },
    [repositoryId, routeConversationId, navigate]
  )

  const sendQuestion = useCallback(
    async (rawQuestion) => {
      const question = rawQuestion.trim()
      if (!question || isSubmitting) {
        return false
      }
      if (activeJob && ACTIVE_STATUSES.has(activeJob.status)) {
        return false
      }

      setIsSubmitting(true)
      setSubmitError('')

      try {
        let targetConversationId = routeConversationId
        if (!targetConversationId) {
          const autoTitle = question.length > 72 ? `${question.slice(0, 69)}...` : question
          const created = await createConversation(repositoryId, { title: autoTitle })
          justCreatedConvIdRef.current = created.id
          setConversations((prev) => [created, ...prev.filter((c) => c.id !== created.id)])
          setActiveConversation({ ...created, messages: [] })
          targetConversationId = created.id
          navigate(`/repositories/${repositoryId}/chat/${created.id}`, { replace: true })
        }

        const accepted = await submitQuestion(targetConversationId, question)
        if (accepted.message) {
          setMessages((prev) => mergeMessages(prev, [accepted.message]))
        }
        setConversations((prev) =>
          prev.map((c) =>
            c.id === targetConversationId
              ? { ...c, updatedAt: new Date().toISOString() }
              : c
          )
        )
        startPollingJob(accepted.jobId, targetConversationId, accepted.jobStatus)
        return true
      } catch (err) {
        setSubmitError(err.message || 'Failed to submit question.')
        return false
      } finally {
        setIsSubmitting(false)
      }
    },
    [
      routeConversationId,
      repositoryId,
      isSubmitting,
      activeJob,
      navigate,
      startPollingJob,
    ]
  )

  const retryFailedJob = useCallback(async () => {
    if (!activeJob?.id || activeJob.status !== 'failed') {
      return
    }
    try {
      const retried = await retryIndexingJob(activeJob.id)
      startPollingJob(retried.id, activeJob.conversationId, retried.status)
    } catch (err) {
      setActiveJob((prev) =>
        prev
          ? {
              ...prev,
              error: err.message || 'Failed to retry question.',
            }
          : null
      )
    }
  }, [activeJob, startPollingJob])

  const isGenerating = Boolean(activeJob && ACTIVE_STATUSES.has(activeJob.status))

  return {
    repository,
    conversations,
    isLoadingSidebar,
    sidebarError,
    activeConversation,
    messages,
    isLoadingMessages,
    messagesError,
    isCreating,
    isSubmitting,
    submitError,
    activeJob,
    isGenerating,
    createNewConversation,
    selectConversation,
    sendQuestion,
    retryFailedJob,
  }
}
