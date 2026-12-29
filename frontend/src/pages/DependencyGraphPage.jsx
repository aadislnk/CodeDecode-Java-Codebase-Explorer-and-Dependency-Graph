import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import {
  Background,
  Controls,
  MiniMap,
  ReactFlow,
  useEdgesState,
  useNodesState,
} from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import { getClassDetails, listRepositoryClasses } from '../api/explorer.js'
import { getDependencyGraph } from '../api/graph.js'
import { getRepository } from '../api/repositories.js'
import { ErrorBanner } from '../components/common/ErrorBanner.jsx'
import { RepositoryWorkspaceHeader } from '../components/explorer/RepositoryWorkspaceHeader.jsx'
import { ClassGraphNode } from '../components/graph/ClassGraphNode.jsx'
import { GraphControlsBar } from '../components/graph/GraphControlsBar.jsx'
import { GraphErrorBoundary } from '../components/graph/GraphErrorBoundary.jsx'
import { GraphInspectorPanel } from '../components/graph/GraphInspectorPanel.jsx'
import { buildFlowGraph } from '../utils/graphLayout.js'
import '../styles/explorer.css'
import '../styles/graph.css'

const NODE_TYPES = {
  classNode: ClassGraphNode,
}

const DEFAULT_MAX_NODES = '200'

export function DependencyGraphPage() {
  const { repositoryId } = useParams()
  const navigate = useNavigate()
  const reactFlowRef = useRef(null)

  const [repository, setRepository] = useState(null)
  const [isLoadingRepo, setIsLoadingRepo] = useState(true)
  const [repoError, setRepoError] = useState('')

  const [classes, setClasses] = useState([])

  const [startClassId, setStartClassId] = useState('')
  const [direction, setDirection] = useState('BOTH')
  const [maxDepth, setMaxDepth] = useState('')
  const [maxNodes, setMaxNodes] = useState(DEFAULT_MAX_NODES)
  const [selectedTypes, setSelectedTypes] = useState([])

  const [graphData, setGraphData] = useState(null)
  const [uniqueEdgeCount, setUniqueEdgeCount] = useState(0)
  const [isLoadingGraph, setIsLoadingGraph] = useState(true)
  const [graphError, setGraphError] = useState('')

  const [nodes, setNodes, onNodesChange] = useNodesState([])
  const [edges, setEdges, onEdgesChange] = useEdgesState([])

  const [selectedNodeId, setSelectedNodeId] = useState(null)
  const [selectedEdgeData, setSelectedEdgeData] = useState(null)
  const [hoveredNodeId, setHoveredNodeId] = useState(null)

  const [classDetails, setClassDetails] = useState(null)
  const [isLoadingDetails, setIsLoadingDetails] = useState(false)
  const [detailsError, setDetailsError] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    setIsLoadingRepo(true)
    setRepoError('')

    Promise.all([
      getRepository(repositoryId, { signal: controller.signal }),
      listRepositoryClasses(repositoryId, {
        size: 100,
        page: 0,
        sortBy: 'QUALIFIED_NAME',
        sortDir: 'ASC',
        signal: controller.signal,
      }),
    ])
      .then(([repoData, classesPage]) => {
        setRepository(repoData)
        setClasses(classesPage?.items ?? classesPage?.content ?? [])
      })
      .catch((err) => {
        if (err.name !== 'AbortError') {
          setRepoError(err.message || 'Failed to load repository.')
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setIsLoadingRepo(false)
        }
      })

    return () => controller.abort()
  }, [repositoryId])

  useEffect(() => {
    const controller = new AbortController()
    setIsLoadingGraph(true)
    setGraphError('')
    setHoveredNodeId(null)

    const parsedMaxDepth =
      startClassId && maxDepth !== '' ? Math.min(20, Math.max(0, Number(maxDepth))) : undefined
    const parsedMaxNodes =
      maxNodes !== '' ? Math.min(1000, Math.max(1, Number(maxNodes))) : undefined

    getDependencyGraph(repositoryId, {
      dependencyTypes: selectedTypes,
      startClassId: startClassId || undefined,
      direction: startClassId ? direction : undefined,
      maxDepth: Number.isNaN(parsedMaxDepth) ? undefined : parsedMaxDepth,
      maxNodes: Number.isNaN(parsedMaxNodes) ? undefined : parsedMaxNodes,
      signal: controller.signal,
    })
      .then((data) => {
        setGraphData(data)
        const {
          nodes: flowNodes,
          edges: flowEdges,
          uniqueEdgeCount: pairCount,
        } = buildFlowGraph(data, { startClassId })
        setNodes(flowNodes)
        setEdges(flowEdges)
        setUniqueEdgeCount(pairCount)
        setSelectedNodeId(null)
        setSelectedEdgeData(null)
        setHoveredNodeId(null)
        setClassDetails(null)
        setDetailsError('')
      })
      .catch((err) => {
        if (err.name !== 'AbortError') {
          setGraphError(err.message || 'Failed to load dependency graph.')
          setGraphData(null)
          setNodes([])
          setEdges([])
          setUniqueEdgeCount(0)
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setIsLoadingGraph(false)
        }
      })

    return () => controller.abort()
  }, [
    repositoryId,
    startClassId,
    direction,
    maxDepth,
    maxNodes,
    selectedTypes,
    setNodes,
    setEdges,
  ])

  // Fit view after nodes/edges are loaded and ReactFlow is ready
  useEffect(() => {
    if (nodes.length > 0 && reactFlowRef.current) {
      // Small delay to ensure ReactFlow has measured the container
      const timer = setTimeout(() => {
        reactFlowRef.current.fitView({ padding: 0.14, duration: 300 })
      }, 50)
      return () => clearTimeout(timer)
    }
  }, [nodes.length, edges.length])

  useEffect(() => {
    if (!selectedNodeId) {
      setClassDetails(null)
      setDetailsError('')
      return
    }

    const controller = new AbortController()
    setIsLoadingDetails(true)
    setDetailsError('')

    getClassDetails(repositoryId, selectedNodeId, { signal: controller.signal })
      .then((details) => {
        setClassDetails(details)
      })
      .catch((err) => {
        if (err.name !== 'AbortError') {
          setDetailsError(err.message || 'Failed to load class details.')
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setIsLoadingDetails(false)
        }
      })

    return () => controller.abort()
  }, [repositoryId, selectedNodeId])

  const nodesById = useMemo(() => {
    const map = {}
    for (const node of graphData?.nodes || []) {
      map[node.id] = node
    }
    return map
  }, [graphData])

  const selectedNode = selectedNodeId ? nodesById[selectedNodeId] || null : null

  const connectedNodeIds = useMemo(() => {
    if (!hoveredNodeId) return new Set()
    const connected = new Set()
    for (const edge of edges) {
      if (edge.source === hoveredNodeId) connected.add(edge.target)
      if (edge.target === hoveredNodeId) connected.add(edge.source)
    }
    return connected
  }, [edges, hoveredNodeId])

  const visibleNodes = useMemo(
    () =>
      nodes.map((node) => {
        const classes = (node.className || '').split(/\s+/).filter(Boolean)
        const isConnected = connectedNodeIds.has(node.id)
        const nextClasses = classes.filter((name) => name !== 'cd-graph-node--connected')
        if (isConnected) nextClasses.push('cd-graph-node--connected')
        return { ...node, className: nextClasses.join(' ') || undefined }
      }),
    [connectedNodeIds, nodes]
  )

  const visibleEdges = useMemo(
    () =>
      edges.map((edge) => {
        const isConnected =
          hoveredNodeId && (edge.source === hoveredNodeId || edge.target === hoveredNodeId)
        const stroke = edge.selected
          ? 'var(--accent-primary)'
          : isConnected
            ? 'var(--accent-info)'
            : edge.style?.stroke
        if (stroke === edge.style?.stroke) return edge
        return {
          ...edge,
          style: { ...edge.style, stroke },
          markerEnd: edge.markerEnd ? { ...edge.markerEnd, color: stroke } : edge.markerEnd,
        }
      }),
    [edges, hoveredNodeId]
  )

  const handleToggleType = useCallback((type) => {
    setSelectedTypes((prev) =>
      prev.includes(type) ? prev.filter((item) => item !== type) : [...prev, type]
    )
  }, [])

  const handleReset = useCallback(() => {
    setStartClassId('')
    setDirection('BOTH')
    setMaxDepth('')
    setMaxNodes(DEFAULT_MAX_NODES)
    setSelectedTypes([])
  }, [])

  const handleNodeClick = useCallback((_, node) => {
    setSelectedEdgeData(null)
    setSelectedNodeId(node.id)
  }, [])

  const handleEdgeClick = useCallback((_, edge) => {
    setSelectedNodeId(null)
    setSelectedEdgeData(edge.data || null)
  }, [])

  const handlePaneClick = useCallback(() => {
    setSelectedNodeId(null)
    setSelectedEdgeData(null)
    setHoveredNodeId(null)
  }, [])

  const handleFocusClass = useCallback((classId) => {
    setStartClassId(classId)
  }, [])

  const handleOpenInExplorer = useCallback(
    (repoId, classId) => {
      navigate(`/repositories/${repoId}?classId=${classId}`)
    },
    [navigate]
  )

  const hasSelection = Boolean(selectedNode || selectedEdgeData)
  const hasNodes = nodes.length > 0
  const summaryText = graphData
    ? `${graphData.nodes.length} classes · ${uniqueEdgeCount} links (${graphData.edges.length} refs)`
    : ''

  return (
    <div className="cd-graph-page">
      <RepositoryWorkspaceHeader repository={repository} isLoading={isLoadingRepo} />

      <ErrorBanner message={repoError || graphError} />

      <GraphControlsBar
        classes={classes}
        startClassId={startClassId}
        onChangeStartClassId={setStartClassId}
        direction={direction}
        onChangeDirection={setDirection}
        maxDepth={maxDepth}
        onChangeMaxDepth={setMaxDepth}
        maxNodes={maxNodes}
        onChangeMaxNodes={setMaxNodes}
        selectedTypes={selectedTypes}
        onToggleType={handleToggleType}
        onReset={handleReset}
        summaryText={summaryText}
      />

      {graphData?.truncated ? (
        <div className="cd-graph-banner" role="status">
          <span>
            Showing {graphData.nodes.length} of {graphData.totalNodes} classes (truncated by limit).
            Select a focus class or lower max depth to narrow the subgraph.
          </span>
        </div>
      ) : null}

      <div className={`cd-graph-layout ${hasSelection ? 'cd-graph-layout--with-inspector' : ''}`}>
        <div className="cd-graph-canvas-wrap" aria-label="Dependency graph canvas">
          {isLoadingGraph ? (
            <div className="cd-graph-state">Loading dependency graph…</div>
          ) : !hasNodes ? (
            <div className="cd-graph-state">
              <strong>No classes match the current filters.</strong>
              <span>
                Clear dependency filters, reset the focus class, or index the repository first.
              </span>
            </div>
          ) : (
            <GraphErrorBoundary>
              <ReactFlow
                ref={reactFlowRef}
                nodes={visibleNodes}
                edges={visibleEdges}
                nodeTypes={NODE_TYPES}
                onNodesChange={onNodesChange}
                onEdgesChange={onEdgesChange}
                onNodeClick={handleNodeClick}
                onNodeMouseEnter={(_, node) => setHoveredNodeId(node.id)}
                onNodeMouseLeave={(_, node) =>
                  setHoveredNodeId((current) => (current === node.id ? null : current))
                }
                onEdgeClick={handleEdgeClick}
                onPaneClick={handlePaneClick}
                proOptions={{ hideAttribution: true }}
                fitView={false}
                minZoom={0.2}
                maxZoom={2}
              >
                <Background color="var(--bg-canvas)" gap={22} size={1} />
                <Controls />
                <MiniMap
                  pannable
                  zoomable
                  bgColor="var(--bg-surface)"
                  maskColor="rgba(23, 23, 23, 0.72)"
                  nodeColor="var(--border-strong)"
                />
              </ReactFlow>
            </GraphErrorBoundary>
          )}
        </div>

        {hasSelection ? (
          <GraphInspectorPanel
            repositoryId={repositoryId}
            selectedNode={selectedNode}
            selectedEdge={selectedEdgeData}
            nodesById={nodesById}
            classDetails={classDetails}
            isLoadingDetails={isLoadingDetails}
            detailsError={detailsError}
            onFocusClass={handleFocusClass}
            onOpenInExplorer={handleOpenInExplorer}
            onClose={handlePaneClick}
          />
        ) : null}
      </div>
    </div>
  )
}
