import { useCallback, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { ErrorBanner } from '../components/common/ErrorBanner.jsx'
import { RepositoryWorkspaceHeader } from '../components/explorer/RepositoryWorkspaceHeader.jsx'
import { SearchFiltersForm } from '../components/search/SearchFiltersForm.jsx'
import { SearchResultCard } from '../components/search/SearchResultCard.jsx'
import { useSemanticSearch } from '../hooks/useSemanticSearch.js'
import '../styles/explorer.css'
import '../styles/graph.css'
import '../styles/chat.css'
import '../styles/search.css'

const DEFAULT_TOP_K = '10'

const SEARCH_STATUS_LABELS = {
  queued: 'Queued for semantic search…',
  processing: 'Searching indexed code…',
  retry_wait: 'Waiting to retry semantic search…',
}

export function SemanticSearchPage() {
  const { repositoryId } = useParams()
  const navigate = useNavigate()

  const [query, setQuery] = useState('')
  const [topK, setTopK] = useState(DEFAULT_TOP_K)
  const [minSimilarity, setMinSimilarity] = useState('')
  const [chunkTypes, setChunkTypes] = useState([])
  const [sourceFileId, setSourceFileId] = useState('')

  const search = useSemanticSearch(repositoryId)

  const handleToggleChunkType = useCallback((type) => {
    setChunkTypes((prev) =>
      prev.includes(type) ? prev.filter((item) => item !== type) : [...prev, type]
    )
  }, [])

  const handleResetFilters = useCallback(() => {
    setTopK(DEFAULT_TOP_K)
    setMinSimilarity('')
    setChunkTypes([])
    setSourceFileId('')
  }, [])

  const executeSearch = useCallback(() => {
    const parsedTopK =
      topK !== '' ? Math.min(50, Math.max(1, Number(topK))) : undefined
    const parsedMinSim =
      minSimilarity !== '' ? Math.min(1, Math.max(-1, Number(minSimilarity))) : undefined

    search.runSearch({
      query,
      topK: Number.isNaN(parsedTopK) ? undefined : parsedTopK,
      minSimilarity: Number.isNaN(parsedMinSim) ? undefined : parsedMinSim,
      chunkTypes,
      sourceFileId: sourceFileId || undefined,
    })
  }, [query, topK, minSimilarity, chunkTypes, sourceFileId, search])

  const handleOpenResult = useCallback(
    (result) => {
      const params = new URLSearchParams()
      if (result.sourceFileId) {
        params.set('fileId', result.sourceFileId)
        if (result.startLine != null) {
          params.set('startLine', String(result.startLine))
          params.set('endLine', String(result.endLine ?? result.startLine))
        }
      } else if (result.classId) {
        params.set('classId', result.classId)
      } else {
        return
      }
      navigate(`/repositories/${repositoryId}?${params.toString()}`)
    },
    [navigate, repositoryId]
  )

  const files = search.structure?.files || []
  const job = search.searchJob
  const results = Array.isArray(job?.results) ? job.results : []

  return (
    <div className="cd-search-page">
      <RepositoryWorkspaceHeader
        repository={search.repository}
        structure={search.structure}
        isLoading={search.isLoadingMeta && !search.repository}
      />

      <ErrorBanner message={search.metaError || search.submitError} />

      <SearchFiltersForm
        query={query}
        onChangeQuery={setQuery}
        topK={topK}
        onChangeTopK={setTopK}
        minSimilarity={minSimilarity}
        onChangeMinSimilarity={setMinSimilarity}
        chunkTypes={chunkTypes}
        onToggleChunkType={handleToggleChunkType}
        sourceFileId={sourceFileId}
        onChangeSourceFileId={setSourceFileId}
        files={files}
        isSubmitting={search.isSubmitting}
        isPolling={search.isPolling}
        onSubmit={executeSearch}
        onResetFilters={handleResetFilters}
      />

      {search.isPolling && job ? (
        <div className="cd-chat-status cd-chat-status--pending" role="status">
          <span>
            <span className="cd-chat-status__dot" aria-hidden="true" />
            {SEARCH_STATUS_LABELS[job.status] || 'Searching…'}
          </span>
        </div>
      ) : null}

      {job && (job.status === 'failed' || job.status === 'cancelled') ? (
        <div className="cd-chat-status cd-chat-status--failed" role="alert">
          <span>{job.error || 'Semantic search failed.'}</span>
          {job.status === 'failed' && query.trim() ? (
            <button
              type="button"
              className="cd-btn cd-btn--ghost cd-btn--sm"
              onClick={executeSearch}
            >
              Retry
            </button>
          ) : null}
        </div>
      ) : null}

      {!job ? (
        <p className="cd-search-hint">
          Enter a natural-language query to find matching classes, methods, constructors, or fields.
        </p>
      ) : job.status === 'succeeded' ? (
        results.length === 0 ? (
          <p className="cd-search-hint">
            No matching code chunks found. Try lowering minimum similarity or clearing filters.
          </p>
        ) : (
          <section className="cd-search-results" aria-label="Search results">
            <div className="cd-search-results__summary">
              <span>
                {results.length} {results.length === 1 ? 'result' : 'results'}
                {job.query ? ` for "${job.query}"` : ''}
              </span>
            </div>

            {results.map((result, idx) => (
              <SearchResultCard
                key={result.codeChunkId || `${result.filePath}-${idx}`}
                result={result}
                onOpenResult={handleOpenResult}
              />
            ))}
          </section>
        )
      ) : null}
    </div>
  )
}
