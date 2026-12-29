import { ClassDetailPanel } from '../explorer/ClassDetailPanel.jsx'

export function GraphInspectorPanel({
  repositoryId,
  selectedNode,
  selectedEdge,
  nodesById,
  classDetails,
  isLoadingDetails,
  detailsError,
  onFocusClass,
  onOpenInExplorer,
  onClose,
}) {
  if (!selectedNode && !selectedEdge) {
    return null
  }

  if (selectedEdge && !selectedNode) {
    const sourceNode = nodesById[selectedEdge.sourceClassId]
    const targetNode = nodesById[selectedEdge.targetClassId]
    const dependencyTypes = selectedEdge.dependencyTypes || (selectedEdge.dependencyType ? [selectedEdge.dependencyType] : [])

    return (
      <aside className="cd-explorer-panel cd-graph-inspector-panel" aria-label="Edge details">
        <div className="cd-explorer-panel__header">
          <h2 className="cd-explorer-panel__title">Relationship</h2>
          <button type="button" className="cd-btn cd-btn--ghost cd-btn--sm" onClick={onClose}>
            Close
          </button>
        </div>
        <div className="cd-explorer-panel__body cd-graph-edge-info">
          <div className="cd-graph-edge-types">
            {dependencyTypes.map((type) => (
              <span key={type} className="cd-kind-pill">
                {type}
              </span>
            ))}
          </div>
          <div className="cd-graph-edge-endpoint">
            <span className="cd-graph-edge-endpoint__label">Source</span>
            <button
              type="button"
              className="cd-graph-edge-link"
              onClick={() => onFocusClass(selectedEdge.sourceClassId)}
            >
              {sourceNode?.qualifiedName || selectedEdge.sourceClassId}
            </button>
          </div>
          <div className="cd-graph-edge-endpoint">
            <span className="cd-graph-edge-endpoint__label">Target</span>
            <button
              type="button"
              className="cd-graph-edge-link"
              onClick={() => onFocusClass(selectedEdge.targetClassId)}
            >
              {targetNode?.qualifiedName || selectedEdge.targetClassId}
            </button>
          </div>
        </div>
      </aside>
    )
  }

  return (
    <div className="cd-graph-inspector-stack">
      <div className="cd-graph-node-actions">
        <button
          type="button"
          className="cd-btn cd-btn--ghost cd-btn--sm"
          onClick={() => onFocusClass(selectedNode.id)}
        >
          Focus subgraph
        </button>
        <button
          type="button"
          className="cd-btn cd-btn--primary cd-btn--sm"
          onClick={() => onOpenInExplorer(repositoryId, selectedNode.id)}
        >
          Open source
        </button>
        <button
          type="button"
          className="cd-btn cd-btn--ghost cd-btn--sm"
          onClick={onClose}
        >
          Close
        </button>
      </div>

      <ClassDetailPanel
        classDetails={classDetails}
        isLoading={isLoadingDetails}
        error={detailsError}
        onSelectClass={(classId) => onFocusClass(classId)}
        onViewFullFile={() => onOpenInExplorer(repositoryId, selectedNode.id)}
      />
    </div>
  )
}
