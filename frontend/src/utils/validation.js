const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function validateLoginForm({ email, password }) {
  const errors = {}
  const trimmedEmail = (email || '').trim()

  if (!trimmedEmail) {
    errors.email = 'Email is required.'
  } else if (trimmedEmail.length > 254 || !EMAIL_PATTERN.test(trimmedEmail)) {
    errors.email = 'Please provide a valid email address.'
  }

  if (!password) {
    errors.password = 'Password is required.'
  } else if (password.length > 72) {
    errors.password = 'Password must not exceed 72 characters.'
  }

  return errors
}

export function validateRegisterForm({ email, displayName, password }) {
  const errors = validateLoginForm({ email, password })
  const trimmedName = (displayName || '').trim()

  if (!trimmedName) {
    errors.displayName = 'Display name is required.'
  } else if (trimmedName.length > 100) {
    errors.displayName = 'Display name must not exceed 100 characters.'
  }

  if (!errors.password && password.length < 8) {
    errors.password = 'Password must be at least 8 characters.'
  }

  return errors
}

const OWNER_REGEX = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?$/
const REPO_REGEX = /^[A-Za-z0-9._-]{1,100}$/

export function validateGitHubRepositoryUrl(rawUrl) {
  const trimmed = (rawUrl || '').trim()
  if (!trimmed) {
    return 'GitHub repository URL is required.'
  }
  if (trimmed.length > 2048) {
    return 'Repository URL must not exceed 2048 characters.'
  }

  let parsed
  try {
    parsed = new URL(trimmed)
  } catch {
    return 'Enter a valid HTTPS GitHub repository URL.'
  }

  if (
    parsed.protocol !== 'https:' ||
    parsed.hostname.toLowerCase() !== 'github.com' ||
    parsed.port !== '' ||
    parsed.username !== '' ||
    parsed.password !== '' ||
    parsed.search !== '' ||
    parsed.hash !== ''
  ) {
    return 'Provide an HTTPS GitHub URL in the form https://github.com/owner/repository.'
  }

  const cleanPath = parsed.pathname.replace(/\/+$/, '')
  const segments = cleanPath.replace(/^\/+/, '').split('/')
  if (segments.length !== 2) {
    return 'URL must include both owner and repository name.'
  }

  const owner = segments[0]
  let repo = segments[1]
  if (repo.toLowerCase().endsWith('.git')) {
    repo = repo.slice(0, -4)
  }

  if (!OWNER_REGEX.test(owner) || !REPO_REGEX.test(repo) || repo === '.' || repo === '..') {
    return 'URL contains an invalid GitHub owner or repository name.'
  }

  return null
}
