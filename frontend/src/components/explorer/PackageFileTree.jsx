import { useEffect, useMemo, useState } from 'react'

function PackageBranch({
  node,
  filesByPackage,
  expandedPackages,
  onToggleExpand,
  selectedPackage,
  onSelectPackage,
  selectedFileId,
  onSelectFile,
}) {
  const isExpanded = Boolean(expandedPackages[node.fullPackageName])
  const isSelectedPkg = selectedPackage === node.fullPackageName
  const directFiles = filesByPackage[node.fullPackageName] || []

  return (
    <div className="cd-tree-node">
      <button
        type="button"
        className={`cd-tree-row ${isSelectedPkg ? 'cd-tree-row--active' : ''}`}
        aria-expanded={isExpanded}
        aria-pressed={isSelectedPkg}
        title={`${node.fullPackageName}: ${node.fileCount} files, ${node.classCount} classes`}
        onClick={() => {
          onToggleExpand(node.fullPackageName)
          onSelectPackage(isSelectedPkg ? '' : node.fullPackageName)
        }}
      >
        <span className="cd-tree-row__left">
          <span className="cd-tree-row__tag">{isExpanded ? '▾' : '▸'}</span>
          <span className="cd-tree-row__label">{node.name}</span>
        </span>
        <span className="cd-tree-row__count" aria-label={`${node.fileCount} files and ${node.classCount} classes`}>
          {node.fileCount} files · {node.classCount} classes
        </span>
      </button>

      {isExpanded ? (
        <div className="cd-tree-children">
          {node.children?.map((child) => (
            <PackageBranch
              key={child.fullPackageName}
              node={child}
              filesByPackage={filesByPackage}
              expandedPackages={expandedPackages}
              onToggleExpand={onToggleExpand}
              selectedPackage={selectedPackage}
              onSelectPackage={onSelectPackage}
              selectedFileId={selectedFileId}
              onSelectFile={onSelectFile}
            />
          ))}
          {directFiles.map((file) => {
            const fileName = file.path.split('/').pop() || file.path
            return (
              <button
                key={file.id}
                type="button"
                className={`cd-tree-row ${selectedFileId === file.id ? 'cd-tree-row--active' : ''}`}
                onClick={() => onSelectFile(file)}
                title={`${file.path}: ${file.classCount} classes`}
              >
                <span className="cd-tree-row__left">
                  <span className="cd-tree-row__label">{fileName}</span>
                </span>
                <span className="cd-tree-row__tag">{file.classCount}</span>
              </button>
            )
          })}
        </div>
      ) : null}
    </div>
  )
}

export function PackageFileTree({
  structure,
  isLoading,
  error,
  selectedPackage,
  onSelectPackage,
  selectedFileId,
  onSelectFile,
  pathQuery,
  onChangePathQuery,
  isTreeCollapsed,
  onToggleTree,
}) {
  const [expandedPackages, setExpandedPackages] = useState({})

  useEffect(() => {
    const roots = structure?.packages || []
    if (roots.length === 0) {
      return
    }
    const auto = {}
    let current = roots
    let depth = 0
    while (current.length === 1 && depth < 4) {
      auto[current[0].fullPackageName] = true
      current = current[0].children || []
      depth += 1
    }
    if (Object.keys(auto).length > 0) {
      setExpandedPackages((prev) => ({ ...auto, ...prev }))
    }
  }, [structure])

  const { filesByPackage, defaultPackageFiles, filteredFiles } = useMemo(() => {
    const files = structure?.files || []
    const query = (pathQuery || '').trim().toLowerCase()
    const matchingFiles = query
      ? files.filter((file) => file.path.toLowerCase().includes(query))
      : files

    const grouped = {}
    const defaultPkg = []
    for (const file of matchingFiles) {
      if (file.packageName) {
        if (!grouped[file.packageName]) {
          grouped[file.packageName] = []
        }
        grouped[file.packageName].push(file)
      } else {
        defaultPkg.push(file)
      }
    }
    return {
      filesByPackage: grouped,
      defaultPackageFiles: defaultPkg,
      filteredFiles: matchingFiles,
    }
  }, [structure, pathQuery])

  function toggleExpand(fullPackageName) {
    setExpandedPackages((prev) => ({
      ...prev,
      [fullPackageName]: !prev[fullPackageName],
    }))
  }

  return (
    <aside className="cd-explorer-panel" aria-label="Package and file explorer">
      <div className="cd-explorer-panel__header">
        <h2 className="cd-explorer-panel__title">Packages & Files</h2>
        {selectedPackage ? (
          <button
            type="button"
            className="cd-btn cd-btn--ghost cd-btn--sm"
            onClick={() => onSelectPackage('')}
          >
            All
          </button>
        ) : null}
      </div>

      <div className="cd-explorer-panel__body">
        <div className="cd-tree-toolbar">
          {!isTreeCollapsed && (
            <button
              type="button"
              className="cd-tree-collapse-btn"
              aria-label="Collapse file tree"
              onClick={onToggleTree}
              title="Collapse file tree"
            >
              <span aria-hidden="true">«</span>
              <span className="cd-sr-only">Collapse file tree</span>
            </button>
          )}
          <input
            type="search"
            className="cd-tree-search"
            placeholder="Filter files by path..."
            aria-label="Filter files by path"
            value={pathQuery}
            onChange={(e) => onChangePathQuery(e.target.value)}
          />
        </div>

        {isLoading ? (
          <p className="cd-repo-card__url">Loading structure...</p>
        ) : error ? (
          <p className="cd-repo-card__url">Package structure is unavailable.</p>
        ) : !structure || structure.totalFiles === 0 ? (
          <p className="cd-repo-card__url">
            No indexed files yet. Run indexing from the dashboard first.
          </p>
        ) : pathQuery.trim() ? (
          <div className="cd-tree-scroll">
            {filteredFiles.length === 0 ? (
              <p className="cd-repo-card__url">No files match &ldquo;{pathQuery}&rdquo;.</p>
            ) : (
              filteredFiles.map((file) => (
                <button
                  key={file.id}
                  type="button"
                  className={`cd-tree-row ${selectedFileId === file.id ? 'cd-tree-row--active' : ''}`}
                  onClick={() => onSelectFile(file)}
                  title={`${file.path}: ${file.classCount} classes`}
                >
                  <span className="cd-tree-row__left">
                    <span className="cd-tree-row__label">{file.path}</span>
                  </span>
                  <span className="cd-tree-row__tag">{file.classCount}</span>
                </button>
              ))
            )}
          </div>
        ) : (
          <div className="cd-tree-scroll">
            {structure.packages?.map((pkgNode) => (
              <PackageBranch
                key={pkgNode.fullPackageName}
                node={pkgNode}
                filesByPackage={filesByPackage}
                expandedPackages={expandedPackages}
                onToggleExpand={toggleExpand}
                selectedPackage={selectedPackage}
                onSelectPackage={onSelectPackage}
                selectedFileId={selectedFileId}
                onSelectFile={onSelectFile}
              />
            ))}

            {defaultPackageFiles.map((file) => (
              <button
                key={file.id}
                type="button"
                className={`cd-tree-row ${selectedFileId === file.id ? 'cd-tree-row--active' : ''}`}
                onClick={() => onSelectFile(file)}
                title={`${file.path}: ${file.classCount} classes`}
              >
                <span className="cd-tree-row__left">
                  <span className="cd-tree-row__label">{file.path}</span>
                </span>
                <span className="cd-tree-row__tag">{file.classCount}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </aside>
  )
}
