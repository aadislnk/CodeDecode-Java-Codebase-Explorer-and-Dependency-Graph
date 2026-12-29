import { useState } from 'react'
import { formatDateTime, shortRevision, splitFullName } from '../../utils/formatters.js'
import { IndexingJobList } from './IndexingJobList.jsx'
import { IndexingStatusBadge } from './IndexingStatusBadge.jsx'

const ACTIVE_STATUSES = new Set(['queued', 'processing', 'retry_wait'])

export function RepositoryCard({
  repository,
  jobs,
  isBusy,
  busyJobIds,
  onOpen,
  onStartIndexing,
  onCancelJob,
  onRetryJob,
  onRequestDelete,
}) {
  const [showJobs, setShowJobs] = useState(false)
  const { owner, name } = splitFullName(repository.fullName)
  const latestJob = jobs && jobs.length > 0 ? jobs[0] : null
  const displayStatus = latestJob
    ? latestJob.status
    : repository.lastIndexedRevision
      ? 'succeeded'
      : 'not_indexed'
  const hasActiveJob = latestJob ? ACTIVE_STATUSES.has(latestJob.status) : false
  const rev = shortRevision(repository.lastIndexedRevision)

  return (
    <article className="cd-repo-card">
      <div className="cd-repo-card__top">
        <div className="cd-repo-card__identity">
          <div className="cd-repo-card__title-row">
            <span className="cd-repo-card__name">
              {owner ? <span className="cd-repo-card__owner">{owner}/</span> : null}
              {name || repository.name}
            </span>
            <IndexingStatusBadge status={displayStatus} />
          </div>
          <span className="cd-repo-card__url">{repository.cloneUrl}</span>
        </div>

        <div className="cd-repo-card__actions">
          <button
            type="button"
            className="cd-btn cd-btn--primary cd-btn--sm"
            onClick={() => onOpen(repository.id)}
          >
            Open
          </button>
          <button
            type="button"
            className="cd-btn cd-btn--ghost cd-btn--sm"
            disabled={isBusy || hasActiveJob}
            onClick={() => onStartIndexing(repository.id)}
          >
            {hasActiveJob ? 'Indexing...' : repository.lastIndexedRevision ? 'Re-index' : 'Index'}
          </button>
          <button
            type="button"
            className="cd-btn cd-btn--ghost cd-btn--sm"
            onClick={() => setShowJobs((prev) => !prev)}
          >
            {showJobs ? 'Hide jobs' : `Jobs (${jobs?.length || 0})`}
          </button>
          <button
            type="button"
            className="cd-btn cd-btn--danger cd-btn--sm"
            disabled={isBusy}
            onClick={() => onRequestDelete(repository)}
          >
            Delete
          </button>
        </div>
      </div>

      <div className="cd-repo-card__meta">
        <span className="cd-repo-card__meta-item">
          Branch:{' '}
          <span className="cd-repo-card__mono">{repository.defaultBranch || '—'}</span>
        </span>
        <span className="cd-repo-card__meta-item">
          Revision: <span className="cd-repo-card__mono">{rev || 'Unindexed'}</span>
        </span>
        <span className="cd-repo-card__meta-item">
          Added: <span>{formatDateTime(repository.createdAt)}</span>
        </span>
        {latestJob?.completedAt ? (
          <span className="cd-repo-card__meta-item">
            Last indexed: <span>{formatDateTime(latestJob.completedAt)}</span>
          </span>
        ) : null}
      </div>

      {latestJob?.status === 'failed' && latestJob.lastError && !showJobs ? (
        <div className="cd-job-row__error">Latest error: {latestJob.lastError}</div>
      ) : null}

      {showJobs ? (
        <IndexingJobList
          jobs={jobs}
          busyJobIds={busyJobIds}
          onCancelJob={onCancelJob}
          onRetryJob={onRetryJob}
        />
      ) : null}
    </article>
  )
}
