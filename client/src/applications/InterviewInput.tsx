import { useId } from 'react'

type InterviewInputProps = {
  label: string
  type: 'date' | 'time'
  name: string
  value: string
  onChange: (value: string) => void
  /** Messages for only this input. */
  errors?: string[]
  /** The id of a message for all interviews that also concerns this input. */
  sharedErrorId?: string
}

/** One input of an interview. Unlike `TextField`, it can share a message. */
function InterviewInput({
  label,
  type,
  name,
  value,
  onChange,
  errors = [],
  sharedErrorId,
}: InterviewInputProps) {
  const id = useId()
  const ownErrorId = `${id}-error`
  const errorId = errors.length > 0 ? ownErrorId : sharedErrorId

  return (
    <div className="text-field">
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        type={type}
        name={name}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-invalid={errorId !== undefined}
        aria-describedby={errorId}
      />
      {errors.length > 0 && (
        <div id={ownErrorId}>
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

export default InterviewInput
