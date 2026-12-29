import { useState } from 'react'
import { Outlet } from 'react-router-dom'
import { Button } from '../components/common/Button.jsx'
import { Sidebar } from '../components/layout/Sidebar.jsx'
import '../styles/dashboard.css'

const COLLAPSE_STORAGE_KEY = 'cd_sidebar_collapsed'

export function DashboardLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [isCollapsed, setIsCollapsed] = useState(() => {
    try {
      return window.localStorage.getItem(COLLAPSE_STORAGE_KEY) === 'true'
    } catch {
      return false
    }
  })
  const [totalRepositories, setTotalRepositories] = useState(null)

  const handleToggleCollapse = () => {
    setIsCollapsed((prev) => {
      const next = !prev
      try {
        window.localStorage.setItem(COLLAPSE_STORAGE_KEY, String(next))
      } catch {
        // ignore storage errors
      }
      return next
    })
  }

  return (
    <div className="cd-dashboard-shell">
      <div className="cd-mobile-bar">
        <span className="cd-wordmark">
          <span className="cd-wordmark__glyph" aria-hidden="true">//</span>
          <span>CodeDecode</span>
        </span>
        <Button
          variant="ghost"
          size="sm"
          aria-expanded={sidebarOpen}
          aria-controls="cd-main-sidebar"
          onClick={() => setSidebarOpen((open) => !open)}
        >
          {sidebarOpen ? 'Close' : 'Menu'}
        </Button>
      </div>

      {sidebarOpen ? (
        <button
          type="button"
          className="cd-sidebar-backdrop"
          aria-label="Close navigation"
          onClick={() => setSidebarOpen(false)}
        />
      ) : null}

      <Sidebar
        isOpen={sidebarOpen}
        isCollapsed={isCollapsed}
        onToggleCollapse={handleToggleCollapse}
        onClose={() => setSidebarOpen(false)}
        totalRepositories={totalRepositories}
      />

      <div className="cd-dashboard-body">
        <main className="cd-dashboard-main">
          <Outlet context={{ setTotalRepositories }} />
        </main>
      </div>
    </div>
  )
}
