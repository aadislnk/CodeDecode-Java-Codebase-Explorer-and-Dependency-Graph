import { useState } from 'react'

const CHUNK_TYPE_OPTIONS = ['CLASS', 'METHOD', 'CONSTRUCTOR', 'FIELD']

export function SearchFiltersForm({
  query,
  onChangeQuery,
  topK,
  onChangeTopK,
  minSimilarity,
  onChangeMinSimilarity,
  chunkTypes,
  onToggleChunkType,
  sourceFileId,
  onChangeSourceFileId,
  files,
  isSubmitting,
  isPolling,
  onSubmit,
  onResetFilters,
}) {
  const [filtersOpen, setFiltersOpen] = useState(false)
  const canSubmit = Boolean(query.trim()) && !isSubmitting
  const activeFilterCount =
    (chunkTypes.length > 0 ? 1 : 0) + (sourceFileId ? 1 : 0) + (minSimilarity !== '' ? 1 : 0)

  const handleSubmit = (e) => {
    e.preventDefault()
    if (canSubmit) {
      onSubmit()
    }
  }

  return (
    <form className="cd-search-form" onSubmit={handleSubmit} aria-label="Semantic code search">
      <div className="cd-search-form__query-row">
        <input
          type="text"
          className="cd-class-input cd-search-form__query-input"
          maxLength={1000}
          placeholder="Search codebase in natural language (e.g., JWT validation, cart checkout, retry logic)…"
          value={query}
          onChange={(e) => onChangeQuery(e.target.value)}
        />
        <button
          type="button"
          className={`cd-btn cd-btn--ghost ${filtersOpen ? 'cd-btn--active' : ''}`}
          aria-expanded={filtersOpen}
          onClick={() => setFiltersOpen((open) => !open)}
        >
          Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}
        </button>
        <button type="submit" className="cd-btn cd-btn--primary" disabled={!canSubmit}>
          {isSubmitting ? 'Searching…' : isPolling ? 'Search again' : 'Search'}
        </button>
      </div>

      {filtersOpen ? (
        <div className="cd-search-form__drawer">
          <div className="cd-search-form__filters">
            <label className="cd-graph-inline-field">
              <span>Top K</span>
              <input
                type="number"
                min="1"
                max="50"
                className="cd-class-input cd-graph-number"
                value={topK}
                onChange={(e) => onChangeTopK(e.target.value)}
              />
            </label>

            <label className="cd-graph-inline-field">
              <span>Min similarity</span>
              <input
                type="number"
                min="-1"
                max="1"
                step="0.05"
                placeholder="Any"
                className="cd-class-input cd-search-number"
                value={minSimilarity}
                onChange={(e) => onChangeMinSimilarity(e.target.value)}
              />
            </label>

            <select
              className="cd-class-select cd-search-file-select"
              aria-label="Filter by source file"
              value={sourceFileId}
              onChange={(e) => onChangeSourceFileId(e.target.value)}
            >
              <option value="">All source files</option>
              {files.map((file) => (
                <option key={file.id} value={file.id}>
                  {file.path}
                </option>
              ))}
            </select>

            <button
              type="button"
              className="cd-btn cd-btn--ghost cd-btn--sm"
              onClick={onResetFilters}
            >
              Reset
            </button>
          </div>

          <div className="cd-graph-controls__types">
            {CHUNK_TYPE_OPTIONS.map((type) => {
              const active = chunkTypes.includes(type)
              return (
                <button
                  key={type}
                  type="button"
                  className={`cd-type-pill ${active ? 'cd-type-pill--active' : ''}`}
                  onClick={() => onToggleChunkType(type)}
                >
                  {type}
                </button>
              )
            })}
          </div>
        </div>
      ) : null}
    </form>
  )
}
