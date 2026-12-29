import { Button } from '../common/Button.jsx'
import { RepositoryCard } from './RepositoryCard.jsx'

export function RepositoryList({
  repositories,
  jobsByRepo,
  isLoading,
  busyRepoIds,
  busyJobIds,
  onOpenAdd,
  onOpenRepository,
  onStartIndexing,
  onCancelJob,
  onRetryJob,
  onRequestDelete,
}) {
  if (isLoading) {
    return (
      <section className="cd-empty-state" aria-busy="true">
        <p className="cd-empty-state__title">Loading repositories...</p>
        <p className="cd-empty-state__text">Fetching connected repositories and indexing status.</p>
      </section>
    )
  }

  if (!repositories || repositories.length === 0) {
    return (
      <section className="cd-empty-state">
        <h2 className="cd-empty-state__title">No repositories connected</h2>
        <p className="cd-empty-state__text">
          Add a public GitHub Java repository to index its structure, dependency graph, and code
          chunks.
        </p>
        <Button variant="primary" onClick={onOpenAdd}>
          Add repository
        </Button>
      </section>
    )
  }

  return (
    <section className="cd-repo-list" aria-label="Connected repositories">
      {repositories.map((repo) => (
        <RepositoryCard
          key={repo.id}
          repository={repo}
          jobs={jobsByRepo[repo.id] || []}
          isBusy={Boolean(busyRepoIds[repo.id])}
          busyJobIds={busyJobIds}
          onOpen={onOpenRepository}
          onStartIndexing={onStartIndexing}
          onCancelJob={onCancelJob}
          onRetryJob={onRetryJob}
          onRequestDelete={onRequestDelete}
        />
      ))}
    </section>
  )
}
