import { apiRequest } from './client.js'

export function listRepositories({ signal } = {}) {
  return apiRequest('/api/repositories', { signal })
}

export function getRepository(repositoryId, { signal } = {}) {
  return apiRequest(`/api/repositories/${repositoryId}`, { signal })
}

export function addRepository(repositoryUrl) {
  return apiRequest('/api/repositories', {
    method: 'POST',
    body: { repositoryUrl: repositoryUrl.trim() },
  })
}

export function deleteRepository(repositoryId) {
  return apiRequest(`/api/repositories/${repositoryId}`, {
    method: 'DELETE',
  })
}
