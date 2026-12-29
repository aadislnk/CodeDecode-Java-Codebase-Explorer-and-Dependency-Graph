import './AuthLayout.css'

export function AuthLayout({ title, subtitle, footer, children }) {
  return (
    <main className="cd-auth-shell">
      <div className="cd-auth-container">
        <div className="cd-auth-brand">
          <span className="cd-wordmark">
            <span className="cd-wordmark__glyph" aria-hidden="true">//</span>
            <span>CodeDecode</span>
          </span>
        </div>

        <section className="cd-auth-card" aria-label={title}>
          <header className="cd-auth-header">
            <h1 className="cd-auth-header__title">{title}</h1>
            {subtitle ? <p className="cd-auth-header__subtitle">{subtitle}</p> : null}
          </header>

          {children}
        </section>

        {footer ? <footer className="cd-auth-footer">{footer}</footer> : null}
      </div>
    </main>
  )
}
