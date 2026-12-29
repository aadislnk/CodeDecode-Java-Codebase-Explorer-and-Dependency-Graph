import { useEffect, useRef, useState } from 'react'
import { NavLink, useParams } from 'react-router-dom'
import { useAuth } from '../../hooks/useAuth.js'

function IconRepo() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d="M2.5 3.5h4.2l1.3 1.5h5.5v7.5h-11V3.5z" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" />
    </svg>
  )
}

function IconCode() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d="M5.5 4.5L2 8l3.5 3.5M10.5 4.5L14 8l-3.5 3.5M9 3.5l-2 9" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

function IconGraph() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <circle cx="3.5" cy="8" r="1.8" stroke="currentColor" strokeWidth="1.3" />
      <circle cx="12.5" cy="4" r="1.8" stroke="currentColor" strokeWidth="1.3" />
      <circle cx="12.5" cy="12" r="1.8" stroke="currentColor" strokeWidth="1.3" />
      <path d="M5.2 7.2l5.6-2.4M5.2 8.8l5.6 2.4" stroke="currentColor" strokeWidth="1.2" />
    </svg>
  )
}

function IconSearch() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <circle cx="7" cy="7" r="4.2" stroke="currentColor" strokeWidth="1.3" />
      <path d="M10.2 10.2L13.5 13.5" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
    </svg>
  )
}

function IconChat() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d="M2.5 3.5h11v7.5H6.5L3.5 13.5V11H2.5V3.5z" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" />
    </svg>
  )
}

function getInitials(name, email) {
  const source = (name || email || 'D').trim()
  const parts = source.split(/\s+/)
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase()
  }
  return source.slice(0, 2).toUpperCase()
}

export function Sidebar({
  isOpen,
  isCollapsed,
  onToggleCollapse,
  onClose,
  totalRepositories,
}) {
  const { user, logout } = useAuth()
  const { repositoryId } = useParams()
  const [accountOpen, setAccountOpen] = useState(false)
  const accountRef = useRef(null)

  useEffect(() => {
    if (!accountOpen) {
      return
    }
    const handleOutside = (event) => {
      if (accountRef.current && !accountRef.current.contains(event.target)) {
        setAccountOpen(false)
      }
    }
    const handleEscape = (event) => {
      if (event.key === 'Escape') {
        setAccountOpen(false)
      }
    }
    window.addEventListener('mousedown', handleOutside)
    window.addEventListener('keydown', handleEscape)
    return () => {
      window.removeEventListener('mousedown', handleOutside)
      window.removeEventListener('keydown', handleEscape)
    }
  }, [accountOpen])

  const repoLinks = repositoryId
    ? [
        { to: `/repositories/${repositoryId}`, label: 'Explorer', icon: <IconCode />, end: true },
        { to: `/repositories/${repositoryId}/graph`, label: 'Dependency Graph', icon: <IconGraph /> },
        { to: `/repositories/${repositoryId}/search`, label: 'Semantic Search', icon: <IconSearch /> },
        { to: `/repositories/${repositoryId}/chat`, label: 'Ask AI', icon: <IconChat /> },
      ]
    : []

  const initials = getInitials(user?.displayName, user?.email)

  return (
    <aside
      id="cd-main-sidebar"
      className={`cd-sidebar ${isOpen ? 'cd-sidebar--open' : ''} ${
        isCollapsed ? 'cd-sidebar--collapsed' : ''
      }`}
    >
      <div className="cd-sidebar__top">
        <div className="cd-sidebar__header">
          {!isCollapsed && (
            <NavLink to="/" className="cd-wordmark cd-sidebar__wordmark" onClick={onClose}>
              <span className="cd-wordmark__glyph" aria-hidden="true">//</span>
              <span>CodeDecode</span>
            </NavLink>
          )}
          <button
            type="button"
            className="cd-sidebar__collapse-btn"
            onClick={onToggleCollapse}
            aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {isCollapsed ? '»' : '«'}
          </button>
        </div>

        <nav className="cd-sidebar__nav" aria-label="Main navigation">
          <NavLink
            to="/"
            end
            onClick={onClose}
            title="Repositories"
            className={({ isActive }) =>
              `cd-sidebar__link ${isActive ? 'cd-sidebar__link--active' : ''}`
            }
          >
            <span className="cd-sidebar__link-label">
              <IconRepo />
              {!isCollapsed ? <span>Repositories</span> : null}
            </span>
            {!isCollapsed && typeof totalRepositories === 'number' ? (
              <span className="cd-sidebar__count">{totalRepositories}</span>
            ) : null}
          </NavLink>

          {repoLinks.length > 0 ? (
            <div className="cd-sidebar__group">
              {!isCollapsed ? <div className="cd-sidebar__group-label">Repository</div> : null}
              {repoLinks.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  onClick={onClose}
                  title={item.label}
                  className={({ isActive }) =>
                    `cd-sidebar__link ${isActive ? 'cd-sidebar__link--active' : ''}`
                  }
                >
                  <span className="cd-sidebar__link-label">
                    {item.icon}
                    {!isCollapsed ? <span>{item.label}</span> : null}
                  </span>
                </NavLink>
              ))}
            </div>
          ) : null}
        </nav>
      </div>

      <div className="cd-sidebar__footer" ref={accountRef}>
        {accountOpen ? (
          <div className="cd-account-menu" role="menu">
            <div className="cd-account-menu__info">
              <span className="cd-account-menu__name">{user?.displayName || 'Developer'}</span>
              <span className="cd-account-menu__email">{user?.email}</span>
            </div>
            <button
              type="button"
              role="menuitem"
              className="cd-account-menu__signout"
              onClick={() => {
                setAccountOpen(false)
                logout()
              }}
            >
              Sign out
            </button>
          </div>
        ) : null}

        <button
          type="button"
          className="cd-account-trigger"
          aria-expanded={accountOpen}
          aria-haspopup="menu"
          title={user?.displayName || user?.email || 'Account'}
          onClick={() => setAccountOpen((open) => !open)}
        >
          <span className="cd-account-avatar">{initials}</span>
          {!isCollapsed ? (
            <span className="cd-account-trigger__name">{user?.displayName || 'Account'}</span>
          ) : null}
        </button>
      </div>
    </aside>
  )
}
