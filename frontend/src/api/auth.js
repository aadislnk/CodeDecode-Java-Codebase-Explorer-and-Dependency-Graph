import { apiRequest } from './client.js'

export function registerAccount({ email, displayName, password }) {
  return apiRequest('/api/auth/register', {
    method: 'POST',
    authenticated: false,
    body: {
      email: email.trim(),
      displayName: displayName.trim(),
      password,
    },
  })
}

export function loginAccount({ email, password }) {
  return apiRequest('/api/auth/login', {
    method: 'POST',
    authenticated: false,
    body: {
      email: email.trim(),
      password,
    },
  })
}

export function loginAsDemoAccount() {
  return apiRequest('/api/auth/demo', {
    method: 'POST',
    authenticated: false,
  })
}
