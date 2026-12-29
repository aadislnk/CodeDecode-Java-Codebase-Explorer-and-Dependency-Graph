import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ApiClientError } from '../api/client.js'
import { Button } from '../components/common/Button.jsx'
import { ErrorBanner } from '../components/common/ErrorBanner.jsx'
import { FormField } from '../components/common/FormField.jsx'
import { useAuth } from '../hooks/useAuth.js'
import { AuthLayout } from '../layouts/AuthLayout.jsx'
import { validateRegisterForm } from '../utils/validation.js'

export function RegisterPage() {
  const { register } = useAuth()
  const navigate = useNavigate()

  const [displayName, setDisplayName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [fieldErrors, setFieldErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  async function handleSubmit(event) {
    event.preventDefault()
    setFormError('')

    const errors = validateRegisterForm({ email, displayName, password })
    setFieldErrors(errors)
    if (Object.keys(errors).length > 0) {
      return
    }

    setIsSubmitting(true)
    try {
      await register({ email, displayName, password })
      navigate('/', { replace: true })
    } catch (error) {
      if (error instanceof ApiClientError) {
        const apiFieldErrors = error.getFieldErrors()
        if (Object.keys(apiFieldErrors).length > 0) {
          setFieldErrors(apiFieldErrors)
        }
        setFormError(error.message)
      } else {
        setFormError('Unable to create account right now. Please try again.')
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <AuthLayout
      title="Create account"
      subtitle="Set up a CodeDecode workspace for your Java repositories."
      footer={
        <>
          Already have an account? <Link to="/login">Sign in</Link>
        </>
      }
    >
      <form className="cd-auth-form" onSubmit={handleSubmit} noValidate>
        <ErrorBanner message={formError} />
        <FormField
          id="register-display-name"
          label="Display name"
          type="text"
          value={displayName}
          onChange={(e) => setDisplayName(e.target.value)}
          placeholder="Ada Lovelace"
          autoComplete="name"
          error={fieldErrors.displayName}
          disabled={isSubmitting}
        />
        <FormField
          id="register-email"
          label="Email"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="developer@example.com"
          autoComplete="email"
          error={fieldErrors.email}
          disabled={isSubmitting}
        />
        <FormField
          id="register-password"
          label="Password"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Minimum 8 characters"
          autoComplete="new-password"
          error={fieldErrors.password}
          disabled={isSubmitting}
        />
        <Button type="submit" fullWidth disabled={isSubmitting}>
          {isSubmitting ? 'Creating account...' : 'Create account'}
        </Button>
      </form>
    </AuthLayout>
  )
}
