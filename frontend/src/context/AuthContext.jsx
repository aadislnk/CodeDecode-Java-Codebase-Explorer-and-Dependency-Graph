import { createContext, useCallback, useEffect, useMemo, useState } from 'react'
import { loginAccount, loginAsDemoAccount, registerAccount } from '../api/auth.js'
import { setUnauthorizedHandler } from '../api/client.js'
import { clearStoredAuth, loadStoredAuth, saveStoredAuth } from '../utils/storage.js'

export const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [authState, setAuthState] = useState(() => loadStoredAuth())

  const logout = useCallback(() => {
    clearStoredAuth()
    setAuthState(null)
  }, [])

  useEffect(() => {
    setUnauthorizedHandler(logout)
    return () => setUnauthorizedHandler(null)
  }, [logout])

  const applyAuthResponse = useCallback((authResponse) => {
    const session = {
      accessToken: authResponse.accessToken,
      tokenType: authResponse.tokenType || 'Bearer',
      userId: authResponse.userId,
      email: authResponse.email,
      displayName: authResponse.displayName,
    }
    saveStoredAuth(session)
    setAuthState(session)
    return session
  }, [])

  const login = useCallback(
    async (credentials) => {
      const response = await loginAccount(credentials)
      return applyAuthResponse(response)
    },
    [applyAuthResponse]
  )

  const register = useCallback(
    async (details) => {
      const response = await registerAccount(details)
      return applyAuthResponse(response)
    },
    [applyAuthResponse]
  )

  const loginAsDemo = useCallback(async () => {
    const response = await loginAsDemoAccount()
    return applyAuthResponse(response)
  }, [applyAuthResponse])

  const value = useMemo(
    () => ({
      isAuthenticated: Boolean(authState?.accessToken),
      accessToken: authState?.accessToken || null,
      tokenType: authState?.tokenType || 'Bearer',
      user: authState
        ? {
            userId: authState.userId,
            email: authState.email,
            displayName: authState.displayName,
          }
        : null,
      login,
      loginAsDemo,
      register,
      logout,
    }),
    [authState, login, loginAsDemo, register, logout]
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
