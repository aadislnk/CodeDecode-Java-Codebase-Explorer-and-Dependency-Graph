import { useEffect, useState } from 'react'
import { useNavigate, useOutletContext } from 'react-router-dom'
import { ApiClientError } from '../api/client.js'
import { ErrorBanner } from '../components/common/ErrorBanner.jsx'
import { AddRepositoryDialog } from '../components/dashboard/AddRepositoryDialog.jsx'
import { DashboardHeader } from '../components/dashboard/DashboardHeader.jsx'
import { DeleteRepositoryDialog } from '../components/dashboard/DeleteRepositoryDialog.jsx'
import { RepositoryList } from '../components/dashboard/RepositoryList.jsx'
import { RepositoryStats } from '../components/dashboard/RepositoryStats.jsx'
import { useDashboardRepositories } from '../hooks/useDashboardRepositories.js'

export function DashboardPage() {
  const navigate = useNavigate()
  const outletContext = useOutletContext()
  const setTotalRepositories = outletContext?.setTotalRepositories

  const {
    repositories,
    jobsByRepo,
    stats,
    isLoading,
    error,
    busyRepoIds,
    busyJobIds,
    refresh,
    addRepository,
    deleteRepository,
    startIndexing,
    cancelJob,
    retryJob,
  } = useDashboardRepositories()

  const [isAddOpen, setIsAddOpen] = useState(false)
  const [repoToDelete, setRepoToDelete] = useState(null)
  const [actionError, setActionError] = useState('')
  const [actionSuccess, setActionSuccess] = useState('')
  const [isRefreshing, setIsRefreshing] = useState(false)

  useEffect(() => {
    if (typeof setTotalRepositories === 'function') {
      setTotalRepositories(repositories.length)
    }
  }, [repositories.length, setTotalRepositories])

  async function handleRefresh() {
    setActionError('')
    setIsRefreshing(true)
    try {
      await refresh()
    } finally {
      setIsRefreshing(false)
    }
  }

  async function handleAdd(url, options) {
    setActionError('')
    setActionSuccess('')
    const { repository, indexingError } = await addRepository(url, options)
    if (indexingError) {
      setActionSuccess(`Added ${repository.fullName}.`)
      setActionError(
        indexingError instanceof ApiClientError
          ? `Repository added, but initial indexing failed to queue: ${indexingError.message}`
          : 'Repository added, but initial indexing failed to queue.'
      )
      return
    }
    setActionSuccess(
      options?.startIndexing
        ? `Added ${repository.fullName} and queued initial indexing.`
        : `Added ${repository.fullName}.`
    )
  }

  async function handleStartIndexing(repositoryId) {
    setActionError('')
    setActionSuccess('')
    try {
      await startIndexing(repositoryId)
      setActionSuccess('Indexing job queued.')
    } catch (err) {
      setActionError(err instanceof ApiClientError ? err.message : 'Failed to start indexing.')
    }
  }

  async function handleCancelJob(jobId) {
    setActionError('')
    setActionSuccess('')
    try {
      await cancelJob(jobId)
      setActionSuccess('Indexing job cancelled.')
    } catch (err) {
      setActionError(err instanceof ApiClientError ? err.message : 'Failed to cancel job.')
    }
  }

  async function handleRetryJob(jobId) {
    setActionError('')
    setActionSuccess('')
    try {
      await retryJob(jobId)
      setActionSuccess('Indexing job queued for retry.')
    } catch (err) {
      setActionError(err instanceof ApiClientError ? err.message : 'Failed to retry job.')
    }
  }

  async function handleDelete(repositoryId) {
    setActionError('')
    setActionSuccess('')
    await deleteRepository(repositoryId)
    setActionSuccess('Repository removed.')
  }

  return (
    <>
      <DashboardHeader
        onRefresh={handleRefresh}
        onOpenAdd={() => {
          setActionError('')
          setActionSuccess('')
          setIsAddOpen(true)
        }}
        isRefreshing={isRefreshing}
      />

      <RepositoryStats stats={stats} />

      <ErrorBanner message={error || actionError} />
      {actionSuccess ? (
        <div className="cd-success-banner" role="status">
          {actionSuccess}
        </div>
      ) : null}

      <RepositoryList
        repositories={repositories}
        jobsByRepo={jobsByRepo}
        isLoading={isLoading}
        busyRepoIds={busyRepoIds}
        busyJobIds={busyJobIds}
        onOpenAdd={() => {
          setActionError('')
          setActionSuccess('')
          setIsAddOpen(true)
        }}
        onOpenRepository={(repositoryId) => navigate(`/repositories/${repositoryId}`)}
        onStartIndexing={handleStartIndexing}
        onCancelJob={handleCancelJob}
        onRetryJob={handleRetryJob}
        onRequestDelete={setRepoToDelete}
      />

      <AddRepositoryDialog
        isOpen={isAddOpen}
        onClose={() => setIsAddOpen(false)}
        onAdd={handleAdd}
      />

      <DeleteRepositoryDialog
        repository={repoToDelete}
        onClose={() => setRepoToDelete(null)}
        onConfirm={handleDelete}
      />
    </>
  )
}
