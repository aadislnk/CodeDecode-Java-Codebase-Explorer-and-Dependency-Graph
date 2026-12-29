import { loadStoredAuth } from '../utils/storage.js'

const RAW_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080'
const API_BASE_URL = RAW_BASE_URL.replace(/\/+$/, '')

let unauthorizedHandler = null

export function setUnauthorizedHandler(handler) {
  unauthorizedHandler = handler
}

export class ApiClientError extends Error {
  constructor(status, message, errors = []) {
    super(message)
    this.name = 'ApiClientError'
    this.status = status
    this.errors = Array.isArray(errors) ? errors : []
  }

  getFieldErrors() {
    const fieldMap = {}
    for (const err of this.errors) {
      if (err && err.field && err.message && !fieldMap[err.field]) {
        fieldMap[err.field] = err.message
      }
    }
    return fieldMap
  }
}

export async function apiRequest(
  path,
  { method = 'GET', body, token, tokenType = 'Bearer', authenticated = true, signal } = {}
) {
  const headers = {
    Accept: 'application/json',
  }

  if (body !== undefined) {
    headers['Content-Type'] = 'application/json'
  }

  let resolvedToken = token
  let resolvedType = tokenType
  if (authenticated && !resolvedToken) {
    const stored = loadStoredAuth()
    if (stored?.accessToken) {
      resolvedToken = stored.accessToken
      resolvedType = stored.tokenType || 'Bearer'
    }
  }

  if (authenticated && resolvedToken) {
    headers.Authorization = `${resolvedType} ${resolvedToken}`
  }

  let response
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal,
    })
  } catch (networkError) {
    if (networkError?.name === 'AbortError') {
      throw networkError
    }
    throw new ApiClientError(0, 'Unable to reach the CodeDecode backend server.')
  }

  let payload = null
  const contentType = response.headers.get('content-type') || ''
  if (contentType.includes('application/json')) {
    try {
      payload = await response.json()
    } catch {
      payload = null
    }
  }

  if (response.status === 401 && authenticated && unauthorizedHandler) {
    unauthorizedHandler()
  }

  if (!response.ok || (payload && payload.success === false)) {
    const message = payload?.message || `Request failed with status ${response.status}.`
    const errors = payload?.errors || []
    throw new ApiClientError(response.status, message, errors)
  }

  return payload ? payload.data : null
}
