import { Button } from '../common/Button.jsx'

export function DashboardHeader({ onRefresh, onOpenAdd, isRefreshing }) {
  return (
    <header className="cd-dashboard-header">
      <div>
        <h1 className="cd-dashboard-header__title">Repositories</h1>
        <p className="cd-dashboard-header__subtitle">
          Connect public GitHub Java repositories and monitor indexing status.
        </p>
      </div>
      <div className="cd-dashboard-header__actions">
        <Button variant="ghost" onClick={onRefresh} disabled={isRefreshing}>
          {isRefreshing ? 'Refreshing...' : 'Refresh'}
        </Button>
        <Button variant="primary" onClick={onOpenAdd}>
          Add repository
        </Button>
      </div>
    </header>
  )
}
