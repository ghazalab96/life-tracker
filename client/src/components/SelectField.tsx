import { useId, type ComponentProps } from 'react'
import './fields.css'

type SelectFieldProps = Omit<
  ComponentProps<'select'>,
  'id' | 'aria-invalid' | 'aria-describedby' | 'children' | 'multiple'
> & {
  label: string
  /** The text to show for each value, in the order of the list. */
  options: Record<string, string>
  /** The text of an extra first entry with an empty value. */
  placeholder?: string
  /** Messages to show under the field; none means the field is fine. */
  errors?: string[]
}

/** A labelled list. Other props, including `ref`, go to the `<select>`. */
function SelectField({
  label,
  options,
  placeholder,
  errors = [],
  ...selectProps
}: SelectFieldProps) {
  const id = useId()
  const errorId = `${id}-error`
  const hasErrors = errors.length > 0

  return (
    <div className="text-field">
      <label htmlFor={id}>{label}</label>
      <select
        {...selectProps}
        id={id}
        aria-invalid={hasErrors}
        aria-describedby={hasErrors ? errorId : undefined}
      >
        {placeholder !== undefined && <option value="">{placeholder}</option>}
        {Object.entries(options).map(([value, text]) => (
          <option key={value} value={value}>
            {text}
          </option>
        ))}
      </select>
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

export default SelectField
