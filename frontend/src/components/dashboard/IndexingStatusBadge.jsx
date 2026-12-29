const STATUS_CONFIG = {
  queued: { label: 'Queued', className: 'cd-badge--active' },
  processing: { label: 'Processing', className: 'cd-badge--active' },
  retry_wait: { label: 'Retry Wait', className: 'cd-badge--retry' },
  succeeded: { label: 'Indexed', className: 'cd-badge--succeeded' },
  failed: { label: 'Failed', className: 'cd-badge--failed' },
  cancelled: { label: 'Cancelled', className: 'cd-badge--neutral' },
  not_indexed: { label: 'Not Indexed', className: 'cd-badge--neutral' },
}

export function IndexingStatusBadge({ status }) {
  const config = STATUS_CONFIG[status] || STATUS_CONFIG.not_indexed
  return <span className={`cd-badge ${config.className}`}>{config.label}</span>
}
