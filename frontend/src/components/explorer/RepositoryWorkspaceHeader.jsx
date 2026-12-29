import { Link } from 'react-router-dom'
import { shortRevision } from '../../utils/formatters.js'

export function RepositoryWorkspaceHeader({ repository, structure, isLoading }) {
  const rev = shortRevision(repository?.lastIndexedRevision)

  return (
    <header className="cd-ws-header">
      <div className="cd-ws-header__breadcrumb">
        <Link to="/" className="cd-ws-header__back">
          Repositories
        </Link>
        <span className="cd-ws-header__sep" aria-hidden="true">/</span>
        <h1 className="cd-ws-header__name">
          {isLoading && !repository ? 'Loading…' : repository?.fullName || 'Repository'}
        </h1>
      </div>

      {repository ? (
        <div className="cd-ws-header__meta">
          <span>
            Branch <code className="cd-ws-header__code">{repository.defaultBranch || '—'}</code>
          </span>
          <span>
            Rev <code className="cd-ws-header__code">{rev || 'unindexed'}</code>
          </span>
          {structure ? (
            <span>
              {structure.totalFiles} files · {structure.totalClasses} classes
            </span>
          ) : null}
        </div>
      ) : null}
    </header>
  )
}
