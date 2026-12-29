export function RepositoryStats({ stats }) {
  return (
    <div className="cd-stats-strip" aria-label="Repository overview">
      <span>
        <strong>{stats.total}</strong> total
      </span>
      <span className="cd-stats-strip__sep" aria-hidden="true">·</span>
      <span>
        <strong>{stats.indexed}</strong> indexed
      </span>
      {stats.indexing > 0 ? (
        <>
          <span className="cd-stats-strip__sep" aria-hidden="true">·</span>
          <span className="cd-stats-strip__active">
            <strong>{stats.indexing}</strong> indexing
          </span>
        </>
      ) : null}
      {stats.failed > 0 ? (
        <>
          <span className="cd-stats-strip__sep" aria-hidden="true">·</span>
          <span className="cd-stats-strip__failed">
            <strong>{stats.failed}</strong> failed
          </span>
        </>
      ) : null}
    </div>
  )
}
