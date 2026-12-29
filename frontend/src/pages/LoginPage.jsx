import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { ApiClientError } from '../api/client.js'
import { Button } from '../components/common/Button.jsx'
import { ErrorBanner } from '../components/common/ErrorBanner.jsx'
import { FormField } from '../components/common/FormField.jsx'
import { useAuth } from '../hooks/useAuth.js'
import { AuthLayout } from '../layouts/AuthLayout.jsx'
import { validateLoginForm } from '../utils/validation.js'

export function LoginPage() {
  const { login, loginAsDemo } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [fieldErrors, setFieldErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isDemoSubmitting, setIsDemoSubmitting] = useState(false)

  const redirectTo = location.state?.from?.pathname || '/'

  async function handleSubmit(event) {
    event.preventDefault()
    setFormError('')

    const errors = validateLoginForm({ email, password })
    setFieldErrors(errors)
    if (Object.keys(errors).length > 0) {
      return
    }

    setIsSubmitting(true)
    try {
      await login({ email, password })
      navigate(redirectTo, { replace: true })
    } catch (error) {
      if (error instanceof ApiClientError) {
        const apiFieldErrors = error.getFieldErrors()
        if (Object.keys(apiFieldErrors).length > 0) {
          setFieldErrors(apiFieldErrors)
        }
        setFormError(error.message)
      } else {
        setFormError('Unable to sign in right now. Please try again.')
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  async function handleDemoLogin() {
    setFormError('')
    setIsDemoSubmitting(true)
    try {
      await loginAsDemo()
      navigate(redirectTo, { replace: true })
    } catch (error) {
      setFormError(
        error instanceof ApiClientError
          ? error.message
          : 'Unable to start a demo session right now. Please try again.'
      )
    } finally {
      setIsDemoSubmitting(false)
    }
  }

  return (
    <AuthLayout
      title="Sign in"
      subtitle="Access your connected Java repositories."
      footer={
        <>
          Need an account? <Link to="/register">Create one</Link>
        </>
      }
    >
      <form className="cd-auth-form" onSubmit={handleSubmit} noValidate>
        <ErrorBanner message={formError} />
        <FormField
          id="login-email"
          label="Email"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="developer@example.com"
          autoComplete="email"
          error={fieldErrors.email}
          disabled={isSubmitting || isDemoSubmitting}
        />
        <FormField
          id="login-password"
          label="Password"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Enter your password"
          autoComplete="current-password"
          error={fieldErrors.password}
          disabled={isSubmitting || isDemoSubmitting}
        />
        <Button type="submit" fullWidth disabled={isSubmitting || isDemoSubmitting}>
          {isSubmitting ? 'Signing in...' : 'Sign in'}
        </Button>
        <div className="cd-auth-divider" aria-hidden="true">
          <span>or</span>
        </div>
        <Button
          type="button"
          variant="ghost"
          fullWidth
          disabled={isSubmitting || isDemoSubmitting}
          onClick={handleDemoLogin}
        >
          {isDemoSubmitting ? 'Opening demo...' : 'Log in as Demo User'}
        </Button>
      </form>
    </AuthLayout>
  )
}
