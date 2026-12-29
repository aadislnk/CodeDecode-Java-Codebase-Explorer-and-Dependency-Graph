import { useState } from 'react'

const DEPENDENCY_TYPE_OPTIONS = [
  'EXTENDS',
  'IMPLEMENTS',
  'FIELD_TYPE',
  'PARAMETER_TYPE',
  'RETURN_TYPE',
]

export function GraphControlsBar({
  classes,
  startClassId,
  onChangeStartClassId,
  direction,
  onChangeDirection,
  maxDepth,
  onChangeMaxDepth,
  maxNodes,
  onChangeMaxNodes,
  selectedTypes,
  onToggleType,
  onReset,
  summaryText,
}) {
  const [filtersOpen, setFiltersOpen] = useState(false)
  const hasStartClass = Boolean(startClassId)

  return (
    <section className="cd-graph-toolbar" aria-label="Graph controls">
      <div className="cd-graph-toolbar__main">
        <div className="cd-graph-toolbar__controls">
          <select
            className="cd-class-select cd-graph-select-root"
            aria-label="Focus class"
            value={startClassId}
            onChange={(e) => onChangeStartClassId(e.target.value)}
          >
            <option value="">All classes</option>
            {classes.map((cls) => (
              <option key={cls.id} value={cls.id}>
                {cls.qualifiedName}
              </option>
            ))}
          </select>

          <select
            className="cd-class-select cd-graph-select-dir"
            aria-label="Direction"
            value={direction}
            disabled={!hasStartClass}
            onChange={(e) => onChangeDirection(e.target.value)}
          >
            <option value="BOTH">Both directions</option>
            <option value="OUTGOING">Outgoing</option>
            <option value="INCOMING">Incoming</option>
          </select>

          <button
            type="button"
            className={`cd-btn cd-btn--ghost cd-btn--sm ${filtersOpen ? 'cd-btn--active' : ''}`}
            aria-expanded={filtersOpen}
            onClick={() => setFiltersOpen((open) => !open)}
          >
            Filters{selectedTypes.length > 0 ? ` (${selectedTypes.length})` : ''}
          </button>

          {startClassId || selectedTypes.length > 0 || maxDepth !== '' ? (
            <button type="button" className="cd-btn cd-btn--ghost cd-btn--sm" onClick={onReset}>
              Reset
            </button>
          ) : null}
        </div>

        {summaryText ? <span className="cd-graph-toolbar__summary">{summaryText}</span> : null}
      </div>

      {filtersOpen ? (
        <div className="cd-graph-toolbar__drawer">
          <div className="cd-graph-toolbar__limits">
            <label className="cd-graph-inline-field">
              <span>Max depth</span>
              <input
                type="number"
                min="0"
                max="20"
                className="cd-class-input cd-graph-number"
                placeholder="Any"
                disabled={!hasStartClass}
                value={maxDepth}
                onChange={(e) => onChangeMaxDepth(e.target.value)}
              />
            </label>

            <label className="cd-graph-inline-field">
              <span>Max nodes</span>
              <input
                type="number"
                min="1"
                max="1000"
                className="cd-class-input cd-graph-number"
                value={maxNodes}
                onChange={(e) => onChangeMaxNodes(e.target.value)}
              />
            </label>
          </div>

          <div className="cd-graph-controls__types">
            {DEPENDENCY_TYPE_OPTIONS.map((type) => {
              const active = selectedTypes.includes(type)
              return (
                <button
                  key={type}
                  type="button"
                  className={`cd-type-pill ${active ? 'cd-type-pill--active' : ''}`}
                  onClick={() => onToggleType(type)}
                >
                  {type}
                </button>
              )
            })}
          </div>
        </div>
      ) : null}
    </section>
  )
}
