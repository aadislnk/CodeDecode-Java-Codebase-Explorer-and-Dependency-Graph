import hljs from 'highlight.js/lib/core'
import java from 'highlight.js/lib/languages/java'
import '../../styles/highlight.css'

hljs.registerLanguage('java', java)

function formatLineRange(startLine, endLine) {
  if (startLine == null) {
    return ''
  }
  if (endLine != null && endLine !== startLine) {
    return `L${startLine}–${endLine}`
  }
  return `L${startLine}`
}

function formatSimilarity(similarity) {
  if (typeof similarity !== 'number' || Number.isNaN(similarity)) {
    return null
  }
  return `${(similarity * 100).toFixed(1)}%`
}

export function SearchResultCard({ result, onOpenResult }) {
  const lineRange = formatLineRange(result.startLine, result.endLine)
  const similarityLabel = formatSimilarity(result.similarity)
  const title =
    result.chunkName || result.classSimpleName || result.classQualifiedName || 'Code snippet'
  const canOpen = Boolean(result.sourceFileId || result.classId)

  const highlightedCode = result.content
    ? hljs.highlight(result.content, { language: 'java', ignoreIllegals: true }).value
    : ''

  return (
    <article className="cd-search-card">
      <div className="cd-search-card__header">
        <div className="cd-search-card__title-group">
          {result.chunkType ? (
            <span className="cd-kind-pill">{result.chunkType}</span>
          ) : null}
          <button
            type="button"
            className="cd-search-card__title-btn"
            disabled={!canOpen}
            onClick={() => onOpenResult(result)}
          >
            {title}
          </button>
          {result.classQualifiedName && result.classQualifiedName !== title ? (
            <span className="cd-search-card__class">{result.classQualifiedName}</span>
          ) : null}
        </div>

        <div className="cd-search-card__meta">
          {similarityLabel ? (
            <span className="cd-search-card__score" title={`Raw cosine similarity: ${result.similarity}`}>
              {similarityLabel} match
            </span>
          ) : null}
          <button
            type="button"
            className="cd-btn cd-btn--ghost cd-btn--sm"
            disabled={!canOpen}
            onClick={() => onOpenResult(result)}
          >
            Open in Explorer
          </button>
        </div>
      </div>

      <div className="cd-search-card__path-row">
        <span className="cd-repo-card__mono">{result.filePath || 'Unknown file'}</span>
        {lineRange ? <span className="cd-search-card__lines">{lineRange}</span> : null}
      </div>

      {result.content ? (
        <pre
          className="cd-search-card__snippet"
          onClick={() => canOpen && onOpenResult(result)}
          title={canOpen ? 'Click to open in Repository Explorer' : undefined}
        >
          <code
            className="hljs language-java"
            dangerouslySetInnerHTML={{ __html: highlightedCode }}
          />
        </pre>
      ) : null}
    </article>
  )
}
