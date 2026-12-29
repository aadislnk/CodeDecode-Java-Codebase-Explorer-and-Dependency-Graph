import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  cancelIndexingJob,
  createIndexingJob,
  listRepositoryJobs,
  retryIndexingJob,
} from '../api/jobs.js'
import {
  addRepository,
  deleteRepository,
  listRepositories,
} from '../api/repositories.js'

const ACTIVE_STATUSES = new Set(['queued', 'processing', 'retry_wait'])
const POLL_INTERVAL_MS = 4000

function getLatestIndexingJob(jobs) {
  if (!Array.isArray(jobs) || jobs.length === 0) {
    return null
  }
  return jobs.find((job) => job.jobType === 'repository_index') || null
}

export function useDashboardRepositories() {
  const [repositories, setRepositories] = useState([])
  const [jobsByRepo, setJobsByRepo] = useState({})
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')
  const [busyRepoIds, setBusyRepoIds] = useState({})
  const [busyJobIds, setBusyJobIds] = useState({})
  const mountedRef = useRef(true)

  const fetchAll = useCallback(async ({ showLoading = false } = {}) => {
    if (showLoading) {
      setIsLoading(true)
    }
    setError('')

    try {
      const repoList = await listRepositories()
      const normalizedRepos = Array.isArray(repoList) ? repoList : []

      const jobEntries = await Promise.all(
        normalizedRepos.map(async (repo) => {
          try {
            const jobs = await listRepositoryJobs(repo.id)
            const indexJobs = Array.isArray(jobs)
              ? jobs.filter((job) => job.jobType === 'repository_index')
              : []
            return [repo.id, indexJobs]
          } catch {
            return [repo.id, []]
          }
        })
      )

      if (!mountedRef.current) {
        return
      }
      setRepositories(normalizedRepos)
      setJobsByRepo(Object.fromEntries(jobEntries))
    } catch (err) {
      if (!mountedRef.current) {
        return
      }
      setError(err?.message || 'Failed to load repositories.')
    } finally {
      if (mountedRef.current) {
        setIsLoading(false)
      }
    }
  }, [])

  useEffect(() => {
    mountedRef.current = true
    fetchAll({ showLoading: true })
    return () => {
      mountedRef.current = false
    }
  }, [fetchAll])

  const hasActiveJobs = useMemo(() => {
    return repositories.some((repo) => {
      const latest = getLatestIndexingJob(jobsByRepo[repo.id])
      return latest && ACTIVE_STATUSES.has(latest.status)
    })
  }, [repositories, jobsByRepo])

  useEffect(() => {
    if (!hasActiveJobs) {
      return undefined
    }
    const timer = window.setInterval(() => {
      fetchAll({ showLoading: false })
    }, POLL_INTERVAL_MS)
    return () => window.clearInterval(timer)
  }, [hasActiveJobs, fetchAll])

  const stats = useMemo(() => {
    let indexed = 0
    let indexing = 0
    let failed = 0

    for (const repo of repositories) {
      const latest = getLatestIndexingJob(jobsByRepo[repo.id])
      if (latest) {
        if (ACTIVE_STATUSES.has(latest.status)) {
          indexing += 1
        } else if (latest.status === 'succeeded') {
          indexed += 1
        } else if (latest.status === 'failed') {
          failed += 1
        } else if (repo.lastIndexedRevision) {
          indexed += 1
        }
      } else if (repo.lastIndexedRevision) {
        indexed += 1
      }
    }

    return {
      total: repositories.length,
      indexed,
      indexing,
      failed,
    }
  }, [repositories, jobsByRepo])

  const handleAddRepository = useCallback(
    async (repositoryUrl, { startIndexing = true } = {}) => {
      const created = await addRepository(repositoryUrl)
      let indexingError = null
      if (startIndexing && created?.id) {
        try {
          await createIndexingJob(created.id)
        } catch (err) {
          indexingError = err
        }
      }
      await fetchAll({ showLoading: false })
      return { repository: created, indexingError }
    },
    [fetchAll]
  )

  const handleDeleteRepository = useCallback(
    async (repositoryId) => {
      setBusyRepoIds((prev) => ({ ...prev, [repositoryId]: true }))
      try {
        await deleteRepository(repositoryId)
        await fetchAll({ showLoading: false })
      } finally {
        if (mountedRef.current) {
          setBusyRepoIds((prev) => {
            const next = { ...prev }
            delete next[repositoryId]
            return next
          })
        }
      }
    },
    [fetchAll]
  )

  const handleStartIndexing = useCallback(
    async (repositoryId) => {
      setBusyRepoIds((prev) => ({ ...prev, [repositoryId]: true }))
      try {
        await createIndexingJob(repositoryId)
        await fetchAll({ showLoading: false })
      } finally {
        if (mountedRef.current) {
          setBusyRepoIds((prev) => {
            const next = { ...prev }
            delete next[repositoryId]
            return next
          })
        }
      }
    },
    [fetchAll]
  )

  const handleCancelJob = useCallback(
    async (jobId) => {
      setBusyJobIds((prev) => ({ ...prev, [jobId]: true }))
      try {
        await cancelIndexingJob(jobId)
        await fetchAll({ showLoading: false })
      } finally {
        if (mountedRef.current) {
          setBusyJobIds((prev) => {
            const next = { ...prev }
            delete next[jobId]
            return next
          })
        }
      }
    },
    [fetchAll]
  )

  const handleRetryJob = useCallback(
    async (jobId) => {
      setBusyJobIds((prev) => ({ ...prev, [jobId]: true }))
      try {
        await retryIndexingJob(jobId)
        await fetchAll({ showLoading: false })
      } finally {
        if (mountedRef.current) {
          setBusyJobIds((prev) => {
            const next = { ...prev }
            delete next[jobId]
            return next
          })
        }
      }
    },
    [fetchAll]
  )

  return {
    repositories,
    jobsByRepo,
    stats,
    isLoading,
    error,
    hasActiveJobs,
    busyRepoIds,
    busyJobIds,
    refresh: () => fetchAll({ showLoading: false }),
    addRepository: handleAddRepository,
    deleteRepository: handleDeleteRepository,
    startIndexing: handleStartIndexing,
    cancelJob: handleCancelJob,
    retryJob: handleRetryJob,
  }
}
