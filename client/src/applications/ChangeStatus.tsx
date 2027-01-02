import { useEffect, useRef, useState, type SubmitEvent } from 'react'
import type { FieldErrors, RequestResult } from '../api/request.ts'
import PageMessage from '../components/PageMessage.tsx'
import SelectField from '../components/SelectField.tsx'
import TextField from '../components/TextField.tsx'
import {
  needsApplicationDate,
  STATUS_NAMES,
  type Application,
  type ApplicationStatus,
} from './application.ts'
import { errorMessage } from './errorMessage.ts'
import { today } from './formatDate.ts'
import './applications.css'

/** What is sent to change the status (design D1). */
export type StatusChange = {
  status: ApplicationStatus
  /** Only used by the server if the application has no date yet. */
  applicationDate: string | null
}

type ChangeStatusProps = {
  application: Application
  /** Sends the change. This component shows the errors of the result. */
  onSave: (change: StatusChange) => Promise<RequestResult<Application>>
}

/** The list of statuses. Nothing is saved before the button is selected. */
function ChangeStatus({ application, onSave }: ChangeStatusProps) {
  const formRef = useRef<HTMLFormElement>(null)
  const [status, setStatus] = useState(application.status)
  const [enteredDate, setEnteredDate] = useState<string>()
  const [dateMissing, setDateMissing] = useState(
    application.applicationDate === null,
  )
  const [errors, setErrors] = useState<FieldErrors>({})
  const [message, setMessage] = useState<string>()
  const [busy, setBusy] = useState(false)

  const date = enteredDate ?? today()
  const askForDate = dateMissing && needsApplicationDate(status)

  // Every refused save sets a new `errors` object, so this also runs when the
  // same field is wrong twice in a row.
  useEffect(() => {
    formRef.current
      ?.querySelector<HTMLElement>('[aria-invalid="true"]')
      ?.focus()
  }, [errors])

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    setMessage(undefined)

    const wrongFields = askForDate ? checkDate(event.currentTarget, date) : {}
    setErrors(wrongFields)
    if (Object.keys(wrongFields).length > 0) {
      return
    }

    setBusy(true)
    const result = await onSave({
      status,
      applicationDate: askForDate ? date : null,
    })
    setBusy(false)

    if ('data' in result) {
      setDateMissing(result.data.applicationDate === null)
    } else if ('errors' in result) {
      // Somebody else can have removed the date since this page was opened.
      if (result.errors.applicationDate) {
        setDateMissing(true)
      }
      setErrors(result.errors)
    } else {
      setMessage(errorMessage(result.error))
    }
  }

  return (
    // noValidate: our own messages instead of the browser's.
    <form
      ref={formRef}
      className="change-status"
      aria-label="Change status"
      onSubmit={handleSubmit}
      noValidate
    >
      <SelectField
        label="Status"
        name="status"
        options={STATUS_NAMES}
        value={status}
        onChange={(event) => {
          setStatus(event.target.value as ApplicationStatus)
          setErrors({})
        }}
        errors={errors.status}
      />
      {askForDate && (
        <TextField
          label="When did you apply?"
          type="date"
          name="applicationDate"
          required
          value={date}
          onChange={(event) => setEnteredDate(event.target.value)}
          errors={errors.applicationDate}
        />
      )}
      <PageMessage kind="error" message={message} />
      <button type="submit" disabled={busy}>
        Change status
      </button>
    </form>
  )
}

// The value of a date that is only partly filled in is an empty text, so the
// server could not notice it. Only the browser knows (design D6).
function checkDate(form: HTMLFormElement, date: string): FieldErrors {
  const input = form.querySelector<HTMLInputElement>('input[type="date"]')
  if (input?.validity.badInput) {
    return { applicationDate: ['Enter a valid date.'] }
  }
  return date === '' ? { applicationDate: ['This field is required.'] } : {}
}

export default ChangeStatus
