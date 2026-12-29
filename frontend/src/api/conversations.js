import { apiRequest } from './client.js'

export function listConversations(repositoryId, { signal } = {}) {
  return apiRequest(`/api/repositories/${repositoryId}/conversations`, { signal })
}

export function createConversation(repositoryId, { title } = {}) {
  const payload = title && title.trim() ? { title: title.trim() } : {}
  return apiRequest(`/api/repositories/${repositoryId}/conversations`, {
    method: 'POST',
    body: payload,
  })
}

export function getConversation(conversationId, { signal } = {}) {
  return apiRequest(`/api/conversations/${conversationId}`, { signal })
}

export function submitQuestion(conversationId, question) {
  return apiRequest(`/api/conversations/${conversationId}/messages`, {
    method: 'POST',
    body: { question },
  })
}
