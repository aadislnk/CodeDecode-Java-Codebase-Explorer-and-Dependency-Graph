import { formatDateTime } from '../../utils/formatters.js'
import { IndexingStatusBadge } from './IndexingStatusBadge.jsx'

const CANCELLABLE_STATUSES = new Set(['queued', 'retry_wait'])

export function IndexingJobList({ jobs, busyJobIds, onCancelJob, onRetryJob }) {
  if (!jobs || jobs.length === 0) {
    return (
      <div className="cd-jobs-panel">
        <p className="cd-jobs-panel__title">Indexing History</p>
        <p className="cd-repo-card__url">No indexing jobs have been queued yet.</p>
      </div>
    )
  }

  return (
    <div className="cd-jobs-panel">
      <p className="cd-jobs-panel__title">Indexing Jobs ({jobs.length})</p>
      {jobs.map((job) => {
        const isBusy = Boolean(busyJobIds[job.id])
        const canCancel = CANCELLABLE_STATUSES.has(job.status)
        const canRetry = job.status === 'failed'

        return (
          <div key={job.id} className="cd-job-row">
            <div className="cd-job-row__info">
              <div className="cd-job-row__summary">
                <IndexingStatusBadge status={job.status} />
                <span>
                  Attempt {job.attemptCount}/{job.maxAttempts}
                </span>
                <span>Created {formatDateTime(job.createdAt)}</span>
                {job.completedAt ? (
                  <span>Completed {formatDateTime(job.completedAt)}</span>
                ) : null}
              </div>
              {job.lastError ? <span className="cd-job-row__error">{job.lastError}</span> : null}
            </div>

            <div className="cd-job-row__actions">
              {canCancel ? (
                <button
                  type="button"
                  className="cd-btn cd-btn--ghost cd-btn--sm"
                  disabled={isBusy}
                  onClick={() => onCancelJob(job.id)}
                >
                  {isBusy ? 'Cancelling...' : 'Cancel'}
                </button>
              ) : null}
              {canRetry ? (
                <button
                  type="button"
                  className="cd-btn cd-btn--ghost cd-btn--sm"
                  disabled={isBusy}
                  onClick={() => onRetryJob(job.id)}
                >
                  {isBusy ? 'Retrying...' : 'Retry'}
                </button>
              ) : null}
            </div>
          </div>
        )
      })}
    </div>
  )
}
