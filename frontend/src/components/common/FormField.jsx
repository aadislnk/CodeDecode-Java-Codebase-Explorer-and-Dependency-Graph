export function FormField({
  id,
  label,
  type = 'text',
  value,
  onChange,
  placeholder,
  autoComplete,
  error,
  disabled = false,
}) {
  const inputClasses = ['cd-field__input', error ? 'cd-field__input--error' : '']
    .filter(Boolean)
    .join(' ')

  return (
    <div className="cd-field">
      <label className="cd-field__label" htmlFor={id}>
        {label}
      </label>
      <input
        id={id}
        type={type}
        className={inputClasses}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        autoComplete={autoComplete}
        disabled={disabled}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${id}-error` : undefined}
      />
      {error ? <span id={`${id}-error`} className="cd-field__error">{error}</span> : null}
    </div>
  )
}
