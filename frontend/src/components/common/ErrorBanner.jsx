export function ErrorBanner({ message }) {
  if (!message) {
    return null
  }
  return (
    <div className="cd-error-banner" role="alert">
      {message}
    </div>
  )
}
