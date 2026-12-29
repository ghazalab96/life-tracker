import { useId, type ComponentProps } from 'react'

type TextFieldProps = Omit<
  ComponentProps<'input'>,
  'id' | 'aria-invalid' | 'aria-describedby'
> & {
  label: string
  /** Messages to show under the field; none means the field is fine. */
  errors?: string[]
}

/** A labelled input. Other props, including `ref`, go to the `<input>`. */
function TextField({ label, errors = [], ...inputProps }: TextFieldProps) {
  const id = useId()
  const errorId = `${id}-error`
  const hasErrors = errors.length > 0

  return (
    <div className="text-field">
      <label htmlFor={id}>{label}</label>
      <input
        {...inputProps}
        id={id}
        aria-invalid={hasErrors}
        aria-describedby={hasErrors ? errorId : undefined}
      />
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
