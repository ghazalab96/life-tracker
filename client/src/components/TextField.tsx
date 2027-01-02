import { useId, type ComponentProps } from 'react'
import './fields.css'

type TextFieldProps = Omit<
  ComponentProps<'input'>,
  'id' | 'aria-invalid' | 'aria-describedby'
> & {
  label: string
  /** A short text under the field that says what to enter. */
  help?: string
  /** Messages to show under the field; none means the field is fine. */
  errors?: string[]
}

/** A labelled input. Other props, including `ref`, go to the `<input>`. */
function TextField({ label, help, errors = [], ...inputProps }: TextFieldProps) {
  const id = useId()
  const helpId = `${id}-help`
  const errorId = `${id}-error`
  const hasErrors = errors.length > 0
  const describedBy = [help && helpId, hasErrors && errorId].filter(Boolean)

  return (
    <div className="text-field">
      <label htmlFor={id}>{label}</label>
      <input
        {...inputProps}
        id={id}
        aria-invalid={hasErrors}
        aria-describedby={describedBy.join(' ') || undefined}
      />
      {help && (
        <p id={helpId} className="text-field-help">
          {help}
        </p>
      )}
      {hasErrors && (
        <div id={errorId}>
          {errors.map((error) => (
            <p key={error} className="text-field-error">
              {error}
            </p>
          ))}
        </div>
      )}
    </div>
  )
}

export default TextField
