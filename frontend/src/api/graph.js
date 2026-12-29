import { apiRequest } from './client.js'

export function getDependencyGraph(
  repositoryId,
  {
    dependencyTypes,
    startClassId,
    direction = 'BOTH',
    maxDepth,
    maxNodes = 200,
    signal,
  } = {}
) {
  const params = new URLSearchParams()

  if (Array.isArray(dependencyTypes)) {
    for (const depType of dependencyTypes) {
      if (depType) {
        params.append('dependencyType', depType)
      }
    }
  }
  if (startClassId) {
    params.set('startClassId', startClassId)
  }
  if (direction) {
    params.set('direction', direction)
  }
  if (maxDepth !== undefined && maxDepth !== null && maxDepth !== '') {
    params.set('maxDepth', String(maxDepth))
  }
  if (maxNodes !== undefined && maxNodes !== null && maxNodes !== '') {
    params.set('maxNodes', String(maxNodes))
  }

  const qs = params.toString()
  return apiRequest(
    `/api/repositories/${repositoryId}/dependency-graph${qs ? `?${qs}` : ''}`,
    { signal }
  )
}
