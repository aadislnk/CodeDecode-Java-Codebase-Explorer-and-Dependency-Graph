import { MarkerType } from '@xyflow/react'

const X_STEP = 340
const Y_STEP = 118

const SHORT_DEP_LABEL = {
  EXTENDS: 'extends',
  IMPLEMENTS: 'implements',
  FIELD_TYPE: 'field',
  PARAMETER_TYPE: 'param',
  RETURN_TYPE: 'return',
}

const STRUCTURAL_DEPENDENCIES = new Set(['EXTENDS', 'IMPLEMENTS'])
const TYPE_REFERENCE_DEPENDENCIES = new Set([
  'FIELD_TYPE',
  'PARAMETER_TYPE',
  'RETURN_TYPE',
])

function getDependencyStroke(dependencyTypes) {
  if (dependencyTypes.length > 0 && dependencyTypes.every((type) => STRUCTURAL_DEPENDENCIES.has(type))) {
    return 'color-mix(in srgb, var(--border-strong) 42%, var(--accent-info))'
  }
  if (dependencyTypes.length > 0 && dependencyTypes.every((type) => TYPE_REFERENCE_DEPENDENCIES.has(type))) {
    return 'color-mix(in srgb, var(--border-strong) 42%, var(--accent-warning))'
  }
  return 'color-mix(in srgb, var(--border-strong) 55%, var(--text-muted))'
}

export function extractPackageName(qualifiedName) {
  if (!qualifiedName || typeof qualifiedName !== 'string') {
    return '(default)'
  }
  const lastDot = qualifiedName.lastIndexOf('.')
  return lastDot > 0 ? qualifiedName.slice(0, lastDot) : '(default)'
}

function aggregateEdges(rawEdges, nodeIds) {
  const byPair = new Map()
  for (const edge of rawEdges) {
    if (!nodeIds.has(edge.sourceClassId) || !nodeIds.has(edge.targetClassId)) {
      continue
    }
    const key = `${edge.sourceClassId}->${edge.targetClassId}`
    let group = byPair.get(key)
    if (!group) {
      group = {
        id: key,
        sourceClassId: edge.sourceClassId,
        targetClassId: edge.targetClassId,
        dependencyTypes: [],
        edges: [],
      }
      byPair.set(key, group)
    }
    group.edges.push(edge)
    if (edge.dependencyType && !group.dependencyTypes.includes(edge.dependencyType)) {
      group.dependencyTypes.push(edge.dependencyType)
    }
  }
  return Array.from(byPair.values())
}

function formatEdgeLabel(dependencyTypes) {
  if (!dependencyTypes || dependencyTypes.length === 0) {
    return ''
  }
  const primary = SHORT_DEP_LABEL[dependencyTypes[0]] || dependencyTypes[0]
  if (dependencyTypes.length === 1) {
    return primary
  }
  return `${primary} +${dependencyTypes.length - 1}`
}

export function buildFlowGraph(graphData, { startClassId = null } = {}) {
  const rawNodes = graphData?.nodes || []
  const rawEdges = graphData?.edges || []

  if (rawNodes.length === 0) {
    return { nodes: [], edges: [], uniqueEdgeCount: 0 }
  }

  const nodeIds = new Set(rawNodes.map((n) => n.id))
  const groupedEdges = aggregateEdges(rawEdges, nodeIds)

  const outgoing = new Map()
  const incoming = new Map()
  for (const id of nodeIds) {
    outgoing.set(id, [])
    incoming.set(id, [])
  }

  for (const edge of groupedEdges) {
    if (edge.sourceClassId === edge.targetClassId) {
      continue
    }
    outgoing.get(edge.sourceClassId).push(edge.targetClassId)
    incoming.get(edge.targetClassId).push(edge.sourceClassId)
  }

  const layerById = new Map()

  if (startClassId && nodeIds.has(startClassId)) {
    // Place incoming callers to the left (negative layers) and outgoing dependencies to the right.
    const queue = [startClassId]
    layerById.set(startClassId, 0)
    while (queue.length > 0) {
      const current = queue.shift()
      const currentLayer = layerById.get(current)
      for (const nextId of outgoing.get(current)) {
        if (!layerById.has(nextId)) {
          layerById.set(nextId, currentLayer + 1)
          queue.push(nextId)
        }
      }
      for (const prevId of incoming.get(current)) {
        if (!layerById.has(prevId)) {
          layerById.set(prevId, currentLayer - 1)
          queue.push(prevId)
        }
      }
    }
  } else {
    // Cycle-safe layered layout: start from roots (inDegree === 0), then break cycles by highest net out-degree.
    const remaining = new Set(nodeIds)
    const bfsFrom = (seedId, baseLayer) => {
      const queue = [seedId]
      layerById.set(seedId, baseLayer)
      remaining.delete(seedId)
      while (queue.length > 0) {
        const current = queue.shift()
        const nextLayer = layerById.get(current) + 1
        for (const nextId of outgoing.get(current)) {
          if (remaining.has(nextId)) {
            layerById.set(nextId, nextLayer)
            remaining.delete(nextId)
            queue.push(nextId)
          }
        }
      }
    }

    const roots = Array.from(nodeIds).filter((id) => incoming.get(id).length === 0)
    for (const rootId of roots) {
      if (remaining.has(rootId)) {
        bfsFrom(rootId, 0)
      }
    }

    while (remaining.size > 0) {
      let bestId = null
      let bestScore = -Infinity
      for (const id of remaining) {
        const score = outgoing.get(id).length - incoming.get(id).length
        if (score > bestScore) {
          bestScore = score
          bestId = id
        }
      }
      if (!bestId) {
        break
      }
      bfsFrom(bestId, 0)
    }
  }

  for (const id of nodeIds) {
    if (!layerById.has(id)) {
      layerById.set(id, 0)
    }
  }

  // Normalize min layer to 0
  let minLayer = Infinity
  for (const layer of layerById.values()) {
    if (layer < minLayer) {
      minLayer = layer
    }
  }
  if (minLayer !== 0 && Number.isFinite(minLayer)) {
    for (const [id, layer] of layerById.entries()) {
      layerById.set(id, layer - minLayer)
    }
  }

  const nodesByLayer = new Map()
  for (const rawNode of rawNodes) {
    const layer = layerById.get(rawNode.id) ?? 0
    if (!nodesByLayer.has(layer)) {
      nodesByLayer.set(layer, [])
    }
    nodesByLayer.get(layer).push(rawNode)
  }

  const sortedLayers = Array.from(nodesByLayer.keys()).sort((a, b) => a - b)

  // Initial alphabetical sort per layer, then 1 barycenter pass to reduce edge crossings
  const rowIndexById = new Map()
  for (const layer of sortedLayers) {
    const col = nodesByLayer
      .get(layer)
      .slice()
      .sort((a, b) => a.simpleName.localeCompare(b.simpleName))
    nodesByLayer.set(layer, col)
    col.forEach((n, idx) => rowIndexById.set(n.id, idx))
  }

  for (let i = 1; i < sortedLayers.length; i += 1) {
    const layer = sortedLayers[i]
    const col = nodesByLayer.get(layer).slice()
    col.sort((a, b) => {
      const avgA = averageNeighborRow(incoming.get(a.id), rowIndexById)
      const avgB = averageNeighborRow(incoming.get(b.id), rowIndexById)
      if (avgA !== avgB) {
        return avgA - avgB
      }
      return a.simpleName.localeCompare(b.simpleName)
    })
    nodesByLayer.set(layer, col)
    col.forEach((n, idx) => rowIndexById.set(n.id, idx))
  }

  const flowNodes = []
  for (const layer of sortedLayers) {
    const column = nodesByLayer.get(layer)
    const totalHeight = (column.length - 1) * Y_STEP
    const startY = -totalHeight / 2

    column.forEach((rawNode, rowIdx) => {
      flowNodes.push({
        id: rawNode.id,
        type: 'classNode',
        position: {
          x: layer * X_STEP,
          y: startY + rowIdx * Y_STEP,
        },
        data: {
          ...rawNode,
          packageName: extractPackageName(rawNode.qualifiedName),
          isRoot: rawNode.id === startClassId,
        },
      })
    })
  }

  const showLabels = Boolean(startClassId) || groupedEdges.length <= 22

  const flowEdges = groupedEdges.map((edge) => {
    const stroke = getDependencyStroke(edge.dependencyTypes)
    return {
      id: edge.id,
      source: edge.sourceClassId,
      target: edge.targetClassId,
      label: showLabels ? formatEdgeLabel(edge.dependencyTypes) : undefined,
      type: 'smoothstep',
      markerEnd: {
        type: MarkerType.ArrowClosed,
        width: 15,
        height: 15,
        color: stroke,
      },
      style: {
        stroke,
        strokeWidth: 1.4,
      },
      labelStyle: {
        fontSize: 10.5,
        fontWeight: 500,
        fontFamily: "'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Consolas, monospace",
        fill: 'var(--text-secondary)',
      },
      labelBgStyle: {
        fill: 'var(--bg-surface)',
        fillOpacity: 0.92,
        stroke: 'var(--border-strong)',
        strokeWidth: 1,
      },
      labelBgPadding: [5, 2],
      labelBgBorderRadius: 4,
      data: edge,
    }
  })

  return { nodes: flowNodes, edges: flowEdges, uniqueEdgeCount: groupedEdges.length }
}

function averageNeighborRow(neighbors, rowIndexById) {
  if (!neighbors || neighbors.length === 0) {
    return Number.MAX_SAFE_INTEGER
  }
  let sum = 0
  let count = 0
  for (const id of neighbors) {
    const idx = rowIndexById.get(id)
    if (typeof idx === 'number') {
      sum += idx
      count += 1
    }
  }
  return count > 0 ? sum / count : Number.MAX_SAFE_INTEGER
}
