import { useId, useRef } from 'react'
import type { FieldErrors } from '../api/request.ts'
import InterviewInput from './InterviewInput.tsx'

/** One row of the form. Empty fields are empty texts. */
export type InterviewRow = {
  /**
   * Only for React and for `wrongKeys`; never sent. The rows that are there
   * from the start are numbered from 0.
   */
  key: number
  date: string
  time: string
}

type InterviewFieldsProps = {
  rows: InterviewRow[]
  onChange: (rows: InterviewRow[]) => void
  /**
   * The errors of the form. The server reports all problems of the interviews
   * together under `interviewDates`; the form itself uses the names of the inputs.
   */
  errors: FieldErrors
  /** The rows to mark when there are errors of the server. */
  wrongKeys: number[]
}

/** The interviews in the form for an application: any number of rows. */
function InterviewFields({
  rows,
  onChange,
  errors,
  wrongKeys,
}: InterviewFieldsProps) {
  const id = useId()
  const errorId = `${id}-error`
  const nextKey = useRef(rows.length)
  const addButton = useRef<HTMLButtonElement>(null)
  const serverErrors = errors.interviewDates ?? []
  const hasErrors = serverErrors.length > 0

  function change(key: number, part: Partial<InterviewRow>) {
    onChange(rows.map((row) => (row.key === key ? { ...row, ...part } : row)))
  }

  function add() {
    onChange([...rows, { key: nextKey.current++, date: '', time: '' }])
  }

  function remove(key: number) {
    onChange(rows.filter((row) => row.key !== key))
    // The button that had the focus is gone.
    addButton.current?.focus()
  }

  return (
    <fieldset
      className="interviews"
      aria-describedby={hasErrors ? errorId : undefined}
    >
      <legend>Interviews</legend>
      {hasErrors && (
        <div id={errorId}>
          {serverErrors.map((error) => (
            <p key={error} className="text-field-error">
              {error}
            </p>
          ))}
        </div>
      )}
      {rows.map(({ key, date, time }, index) => {
        const isWrong = hasErrors && wrongKeys.includes(key)
        const dateName = `interviewDate-${key}`
        const timeName = `interviewTime-${key}`

        return (
          <div
            key={key}
            className="interview"
            role="group"
            aria-label={`Interview ${index + 1}`}
          >
            <InterviewInput
              label="Date"
              type="date"
              name={dateName}
              value={date}
              onChange={(value) => change(key, { date: value })}
              errors={errors[dateName]}
              sharedErrorId={isWrong ? errorId : undefined}
            />
            <InterviewInput
              label="Time (optional)"
              type="time"
              name={timeName}
              value={time}
              onChange={(value) => change(key, { time: value })}
              errors={errors[timeName]}
            />
            <button
              type="button"
              className="button-secondary"
              onClick={() => remove(key)}
            >
              Remove
            </button>
          </div>
        )
      })}
      <button
        ref={addButton}
        type="button"
        className="button-secondary"
        onClick={add}
      >
        Add interview
      </button>
    </fieldset>
  )
}

export default InterviewFields
