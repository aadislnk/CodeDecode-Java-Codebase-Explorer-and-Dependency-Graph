import { useEffect, useMemo, useRef } from 'react'
import { shortRevision } from '../../utils/formatters.js'
import { tokenizeJavaLines } from '../../utils/javaHighlight.js'
import { ErrorBanner } from '../common/ErrorBanner.jsx'

export function SourceCodeViewer({
  sourceData,
  highlightRange,
  isLoading,
  error,
  headerAction,
  isTreeCollapsed,
  onToggleTree,
}) {
  const firstHighlightedRef = useRef(null)

  const tokenizedLines = useMemo(
    () => tokenizeJavaLines(sourceData?.content || ''),
    [sourceData?.content]
  )

  const baseLineNumber = sourceData?.startLine || 1
  const highlightStart = highlightRange?.startLine ?? null
  const highlightEnd = highlightRange?.endLine ?? highlightStart

  useEffect(() => {
    if (firstHighlightedRef.current) {
      firstHighlightedRef.current.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'smooth' })
    }
  }, [sourceData?.sourceFileId, highlightStart, highlightEnd])

  return (
    <section className="cd-explorer-panel cd-source-panel" aria-label="Source code viewer">
      <div className={`cd-explorer-panel__header ${isTreeCollapsed ? 'cd-source-header--tree-collapsed' : ''}`}>
        {isTreeCollapsed ? (
          <button
            type="button"
            className="cd-tree-expand-btn"
            aria-label="Show file tree"
            onClick={onToggleTree}
            title="Show file tree"
          >
            <span aria-hidden="true">▸</span>
            <span className="cd-sr-only">Show file tree</span>
          </button>
        ) : null}
        {sourceData ? (
          <h2 className="cd-explorer-panel__title" title={sourceData.path}>
            {sourceData.path}
          </h2>
        ) : null}
        <div className="cd-source-header__right">
          {sourceData ? (
            <div className="cd-detail-meta">
              <span>Lines {sourceData.startLine}–{sourceData.endLine}</span>
              <span>{sourceData.totalLines} lines</span>
              {sourceData.revision ? (
                <span className="cd-repo-card__mono">{shortRevision(sourceData.revision)}</span>
              ) : null}
            </div>
          ) : null}
          {headerAction}
        </div>
      </div>

      {error ? (
        <div className="cd-explorer-panel__body">
          <ErrorBanner message={error} />
        </div>
      ) : isLoading ? (
        <div className="cd-code-viewer__state" role="status">
          Loading source code...
        </div>
      ) : !sourceData ? (
        <div className="cd-code-viewer__state">
          Select a Java file or class to inspect its source code.
        </div>
      ) : (
        <div className="cd-code-viewer">
          <table className="cd-code-table">
            <tbody>
              {tokenizedLines.map((tokens, index) => {
                const lineNumber = baseLineNumber + index
                const isHighlighted =
                  highlightStart !== null &&
                  lineNumber >= highlightStart &&
                  lineNumber <= highlightEnd
                const isFirstHighlight = highlightStart !== null && lineNumber === highlightStart

                return (
                  <tr
                    key={lineNumber}
                    ref={isFirstHighlight ? firstHighlightedRef : undefined}
                    className={isHighlighted ? 'cd-code-line--highlighted' : ''}
                  >
                    <td className="cd-code-ln">{lineNumber}</td>
                    <td className="cd-code-text">
                      {tokens.length === 0
                        ? '\u00A0'
                        : tokens.map((token, tokIdx) => (
                            <span
                              key={tokIdx}
                              className={
                                token.type !== 'plain' ? `cd-tok-${token.type}` : undefined
                              }
                            >
                              {token.text}
                            </span>
                          ))}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}
