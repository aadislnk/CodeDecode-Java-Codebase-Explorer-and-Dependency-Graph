import { apiRequest } from './client.js'

export function submitSemanticSearch(
  repositoryId,
  { query, topK, minSimilarity, chunkTypes, sourceFileId }
) {
  const body = { query }
  if (topK !== undefined && topK !== null && topK !== '') {
    body.topK = Number(topK)
  }
  if (minSimilarity !== undefined && minSimilarity !== null && minSimilarity !== '') {
    body.minSimilarity = Number(minSimilarity)
  }
  if (Array.isArray(chunkTypes) && chunkTypes.length > 0) {
    body.chunkTypes = chunkTypes
  }
  if (sourceFileId) {
    body.sourceFileId = sourceFileId
  }

  return apiRequest(`/api/repositories/${repositoryId}/search`, {
    method: 'POST',
    body,
  })
}

export function getSemanticSearchResult(repositoryId, searchId, { signal } = {}) {
  return apiRequest(`/api/repositories/${repositoryId}/search/${searchId}`, {
    signal,
  })
}
