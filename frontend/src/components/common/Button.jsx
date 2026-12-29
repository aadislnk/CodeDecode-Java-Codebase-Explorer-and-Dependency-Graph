export function Button({
  children,
  type = 'button',
  variant = 'primary',
  fullWidth = false,
  disabled = false,
  onClick,
  ...buttonProps
}) {
  const classes = [
    'cd-btn',
    variant === 'ghost' ? 'cd-btn--ghost' : 'cd-btn--primary',
    fullWidth ? 'cd-btn--full' : '',
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <button type={type} className={classes} disabled={disabled} onClick={onClick} {...buttonProps}>
      {children}
    </button>
  )
}
