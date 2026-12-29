const AUTH_STORAGE_KEY = 'codedecode.auth'

export function isTokenExpired(accessToken) {
  if (!accessToken || typeof accessToken !== 'string') {
    return true
  }
  const parts = accessToken.split('.')
  if (parts.length !== 3) {
    return true
  }
  try {
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/')
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=')
    const payload = JSON.parse(atob(padded))
    if (typeof payload.exp !== 'number') {
      return false
    }
    return payload.exp * 1000 <= Date.now()
  } catch {
    return true
  }
}

export function loadStoredAuth() {
  try {
    const raw = window.localStorage.getItem(AUTH_STORAGE_KEY)
    if (!raw) {
      return null
    }
    const parsed = JSON.parse(raw)
    if (!parsed || !parsed.accessToken || isTokenExpired(parsed.accessToken)) {
      clearStoredAuth()
      return null
    }
    return parsed
  } catch {
    clearStoredAuth()
    return null
  }
}

export function saveStoredAuth(authData) {
  window.localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(authData))
}

export function clearStoredAuth() {
  window.localStorage.removeItem(AUTH_STORAGE_KEY)
}
