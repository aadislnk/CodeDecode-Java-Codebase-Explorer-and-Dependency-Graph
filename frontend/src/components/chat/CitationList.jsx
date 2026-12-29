function formatLineRange(startLine, endLine) {
  if (startLine == null) {
    return ''
  }
  if (endLine != null && endLine !== startLine) {
    return `:${startLine}–${endLine}`
  }
  return `:${startLine}`
}

function getFileName(filePath) {
  if (!filePath) {
    return 'Source file'
  }
  const parts = filePath.split('/')
  return parts[parts.length - 1] || filePath
}

export function CitationList({ citations, onOpenCitation }) {
  if (!Array.isArray(citations) || citations.length === 0) {
    return null
  }

  return (
    <div className="cd-citations" aria-label="Source citations">
      <span className="cd-citations__label">Sources:</span>
      <div className="cd-citations__list">
        {citations.map((citation, idx) => {
          const indexLabel = citation.index ?? idx + 1
          const lineRange = formatLineRange(citation.startLine, citation.endLine)
          const fileName = getFileName(citation.filePath)
          const symbolLabel = citation.chunkName || citation.classSimpleName || ''
          const canNavigate = Boolean(citation.sourceFileId || citation.classId)

          return (
            <button
              key={citation.codeChunkId || `${citation.filePath}-${indexLabel}-${idx}`}
              type="button"
              className="cd-citation-link"
              disabled={!canNavigate}
              title={
                citation.filePath
                  ? `${citation.filePath}${lineRange ? ` (${lineRange.slice(1)})` : ''}`
                  : undefined
              }
              onClick={() => onOpenCitation(citation)}
            >
              <span className="cd-citation-link__index">[{indexLabel}]</span>
              <span className="cd-citation-link__file">
                {fileName}
                {lineRange}
              </span>
              {symbolLabel ? (
                <span className="cd-citation-link__symbol">({symbolLabel})</span>
              ) : null}
            </button>
          )
        })}
      </div>
    </div>
  )
}
