import { useEffect, useMemo, useRef, useState } from 'react'
import { useParams, useSearchParams } from 'react-router-dom'
import { ErrorBanner } from '../components/common/ErrorBanner.jsx'
import { ClassDetailPanel } from '../components/explorer/ClassDetailPanel.jsx'
import { PackageFileTree } from '../components/explorer/PackageFileTree.jsx'
import { RepositoryWorkspaceHeader } from '../components/explorer/RepositoryWorkspaceHeader.jsx'
import { SourceCodeViewer } from '../components/explorer/SourceCodeViewer.jsx'
import { useRepositoryExplorer } from '../hooks/useRepositoryExplorer.js'
import '../styles/explorer.css'

const EXPLORER_TREE_WIDTH_KEY = 'cd_explorer_tree_width'
const EXPLORER_TREE_COLLAPSED_KEY = 'cd_explorer_tree_collapsed'
const MIN_TREE_WIDTH = 200
const MAX_TREE_WIDTH = 500
const DEFAULT_TREE_WIDTH = 280

export function RepositoryExplorerPage() {
  const { repositoryId } = useParams()
  const [searchParams] = useSearchParams()
  const shellRef = useRef(null)

  const initialParams = useMemo(
    () => ({
      fileId: searchParams.get('fileId'),
      classId: searchParams.get('classId'),
      startLine: searchParams.get('startLine'),
      endLine: searchParams.get('endLine'),
    }),
    [searchParams]
  )

  const explorer = useRepositoryExplorer(repositoryId, initialParams)
  const [isInspectorOpen, setIsInspectorOpen] = useState(Boolean(initialParams.classId))
  const [mobileRegion, setMobileRegion] = useState('code')
  const [treeWidth, setTreeWidth] = useState(() => {
    try {
      const stored = window.localStorage.getItem(EXPLORER_TREE_WIDTH_KEY)
      if (stored) {
        const parsed = Number(stored)
        if (!Number.isNaN(parsed) && parsed >= MIN_TREE_WIDTH && parsed <= MAX_TREE_WIDTH) {
          return parsed
        }
      }
    } catch {
      // ignore storage errors
    }
    return DEFAULT_TREE_WIDTH
  })
  const [isTreeCollapsed, setIsTreeCollapsed] = useState(() => {
    try {
      return window.localStorage.getItem(EXPLORER_TREE_COLLAPSED_KEY) === 'true'
    } catch {
      return false
    }
  })

  useEffect(() => {
    if (initialParams.classId) {
      setIsInspectorOpen(true)
    }
  }, [initialParams.classId])

  const hasInspectorData = Boolean(
    explorer.classDetails || explorer.isLoadingDetails || explorer.detailsError
  )

  const headerAction = hasInspectorData ? (
    <button
      type="button"
      className={`cd-btn cd-btn--ghost cd-btn--sm ${isInspectorOpen ? 'cd-btn--active' : ''}`}
      onClick={() => setIsInspectorOpen((open) => !open)}
    >
      {isInspectorOpen ? 'Hide details' : 'Class details'}
    </button>
  ) : null

  const handleTreeResize = (clientX) => {
    if (!shellRef.current) return
    const rect = shellRef.current.getBoundingClientRect()
    const newWidth = clientX - rect.left
    const clampedWidth = Math.max(MIN_TREE_WIDTH, Math.min(MAX_TREE_WIDTH, newWidth))
    setTreeWidth(clampedWidth)
    try {
      window.localStorage.setItem(EXPLORER_TREE_WIDTH_KEY, String(clampedWidth))
    } catch {
      // ignore
    }
  }

  const handleToggleTree = () => {
    const next = !isTreeCollapsed
    setIsTreeCollapsed(next)
    try {
      window.localStorage.setItem(EXPLORER_TREE_COLLAPSED_KEY, String(next))
    } catch {
      // ignore
    }
  }

  const sidebarStyle = isTreeCollapsed
    ? { width: 0, overflow: 'hidden', borderRight: 'none' }
    : { width: `${treeWidth}px`, flexShrink: 0 }

  return (
    <div className="cd-explorer-page">
      <RepositoryWorkspaceHeader
        repository={explorer.repository}
        structure={explorer.structure}
        isLoading={explorer.isLoadingHeader}
      />

      <ErrorBanner message={explorer.headerError} />

      <nav className="cd-explorer-switcher" aria-label="Explorer sections">
        {[
          ['browse', 'Files'],
          ['code', 'Source Code'],
          ...(hasInspectorData ? [['inspector', 'Class Details']] : []),
        ].map(([region, label]) => (
          <button
            key={region}
            type="button"
            className={`cd-explorer-switcher__item ${
              mobileRegion === region ? 'cd-explorer-switcher__item--active' : ''
            }`}
            aria-pressed={mobileRegion === region}
            onClick={() => setMobileRegion(region)}
          >
            {label}
          </button>
        ))}
      </nav>

      <div
        ref={shellRef}
        className={`cd-explorer-shell ${
          isInspectorOpen && hasInspectorData ? 'cd-explorer-shell--with-inspector' : ''
        }`}
        style={{
          gridTemplateColumns: isTreeCollapsed
            ? '0 minmax(0, 1fr)'
            : hasInspectorData
            ? `${treeWidth}px minmax(0, 1fr) 340px`
            : `${treeWidth}px minmax(0, 1fr)`,
        }}
      >
        <div
          className={`cd-explorer-sidebar ${
            mobileRegion === 'browse' ? 'cd-explorer-region--active' : ''
          }`}
          style={sidebarStyle}
          aria-hidden={isTreeCollapsed}
        >
          <PackageFileTree
            structure={explorer.structure}
            isLoading={explorer.isLoadingHeader}
            error={explorer.headerError}
            selectedPackage={explorer.selectedPackage}
            onSelectPackage={explorer.setSelectedPackage}
            selectedFileId={explorer.selectedFileId}
            onSelectFile={(file) => {
              explorer.selectFile(file)
              setIsInspectorOpen(false)
              setMobileRegion('code')
            }}
            pathQuery={explorer.pathQuery}
            onChangePathQuery={explorer.setPathQuery}
            isTreeCollapsed={isTreeCollapsed}
            onToggleTree={handleToggleTree}
          />
        </div>

        {!isTreeCollapsed && (
          <div
            className="cd-explorer-resizer"
            role="separator"
            aria-label="Resize file tree"
            aria-controls="cd-explorer-code"
            tabIndex={0}
            style={{ left: `${treeWidth}px` }}
            onMouseDown={(e) => {
              e.preventDefault()
              const onMove = (moveEvent) => handleTreeResize(moveEvent.clientX)
              const onUp = () => {
                window.removeEventListener('mousemove', onMove)
                window.removeEventListener('mouseup', onUp)
              }
              window.addEventListener('mousemove', onMove)
              window.addEventListener('mouseup', onUp)
            }}
            onKeyDown={(e) => {
              if (e.key === 'ArrowLeft') {
                const newWidth = Math.max(MIN_TREE_WIDTH, treeWidth - 20)
                setTreeWidth(newWidth)
                try {
                  window.localStorage.setItem(EXPLORER_TREE_WIDTH_KEY, String(newWidth))
                } catch {
                  // ignore
                }
              } else if (e.key === 'ArrowRight') {
                const newWidth = Math.min(MAX_TREE_WIDTH, treeWidth + 20)
                setTreeWidth(newWidth)
                try {
                  window.localStorage.setItem(EXPLORER_TREE_WIDTH_KEY, String(newWidth))
                } catch {
                  // ignore
                }
              }
            }}
          />
        )}

        <div
          id="cd-explorer-code"
          className={`cd-explorer-code ${
            mobileRegion === 'code' ? 'cd-explorer-region--active' : ''
          }`}
        >
          <SourceCodeViewer
            sourceData={explorer.sourceData}
            highlightRange={explorer.highlightRange}
            isLoading={explorer.isLoadingSource}
            error={explorer.sourceError}
            headerAction={headerAction}
            isTreeCollapsed={isTreeCollapsed}
            onToggleTree={handleToggleTree}
          />
        </div>

        {isInspectorOpen && hasInspectorData ? (
          <div
            className={`cd-explorer-inspector ${
              mobileRegion === 'inspector' ? 'cd-explorer-region--active' : ''
            }`}
          >
            <ClassDetailPanel
              classDetails={explorer.classDetails}
              isLoading={explorer.isLoadingDetails}
              error={explorer.detailsError}
              onSelectClass={(classId) => explorer.selectClass(classId)}
              onViewFullFile={explorer.openFullFileForClass}
              onClose={() => setIsInspectorOpen(false)}
            />
          </div>
        ) : null}
      </div>
    </div>
  )
}
