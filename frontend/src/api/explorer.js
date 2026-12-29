import { apiRequest } from './client.js'

function buildQueryString(params) {
  const searchParams = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') {
      searchParams.set(key, String(value))
    }
  }
  const encoded = searchParams.toString()
  return encoded ? `?${encoded}` : ''
}

export function getRepositoryStructure(
  repositoryId,
  { packageName, pathQuery, signal } = {}
) {
  const qs = buildQueryString({ packageName, pathQuery })
  return apiRequest(`/api/repositories/${repositoryId}/structure${qs}`, { signal })
}

export function listRepositoryClasses(
  repositoryId,
  {
    packageName,
    kind,
    query,
    page = 0,
    size = 20,
    sortBy = 'QUALIFIED_NAME',
    sortDir = 'ASC',
    signal,
  } = {}
) {
  const qs = buildQueryString({
    packageName,
    kind,
    query,
    page,
    size,
    sortBy,
    sortDir,
  })
  return apiRequest(`/api/repositories/${repositoryId}/classes${qs}`, { signal })
}

export function getClassDetails(repositoryId, classId, { signal } = {}) {
  return apiRequest(`/api/repositories/${repositoryId}/classes/${classId}`, { signal })
}

export function getFileSource(
  repositoryId,
  fileId,
  { startLine, endLine, signal } = {}
) {
  const qs = buildQueryString({ startLine, endLine })
  return apiRequest(`/api/repositories/${repositoryId}/files/${fileId}/source${qs}`, {
    signal,
  })
}

export function getClassSource(repositoryId, classId, { signal } = {}) {
  return apiRequest(`/api/repositories/${repositoryId}/classes/${classId}/source`, { signal })
}
