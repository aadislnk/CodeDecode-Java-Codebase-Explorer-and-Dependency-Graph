export function formatDateTime(isoString) {
  if (!isoString) {
    return '—'
  }
  const date = new Date(isoString)
  if (Number.isNaN(date.getTime())) {
    return '—'
  }
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date)
}

export function splitFullName(fullName) {
  if (!fullName || typeof fullName !== 'string') {
    return { owner: '', name: '' }
  }
  const parts = fullName.split('/')
  if (parts.length < 2) {
    return { owner: '', name: fullName }
  }
  return {
    owner: parts[0],
    name: parts.slice(1).join('/'),
  }
}

export function shortRevision(revision) {
  if (!revision || typeof revision !== 'string') {
    return null
  }
  return revision.length > 7 ? revision.slice(0, 7) : revision
}
