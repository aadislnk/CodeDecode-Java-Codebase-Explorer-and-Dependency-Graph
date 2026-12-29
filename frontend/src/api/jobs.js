import { apiRequest } from './client.js'

export function listRepositoryJobs(repositoryId, { signal } = {}) {
  return apiRequest(`/api/repositories/${repositoryId}/jobs`, { signal })
}

export function getJob(jobId, { signal } = {}) {
  return apiRequest(`/api/jobs/${jobId}`, { signal })
}

export function createIndexingJob(repositoryId) {
  return apiRequest(`/api/repositories/${repositoryId}/jobs`, {
    method: 'POST',
  })
}

export function cancelIndexingJob(jobId) {
  return apiRequest(`/api/jobs/${jobId}/cancel`, {
    method: 'POST',
  })
}

export function retryIndexingJob(jobId) {
  return apiRequest(`/api/jobs/${jobId}/retry`, {
    method: 'POST',
  })
}
