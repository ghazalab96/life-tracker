import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type SubmitEvent,
} from 'react'
import type { FieldErrors, RequestResult } from '../api/request.ts'
import PageMessage from '../components/PageMessage.tsx'
import SelectField from '../components/SelectField.tsx'
import TextField from '../components/TextField.tsx'
import {
  JOB_TYPE_NAMES,
  needsApplicationDate,
  STATUS_NAMES,
  type Application,
  type ApplicationData,
  type ApplicationStatus,
  type JobType,
} from './application.ts'
import { errorMessage } from './errorMessage.ts'
import InterviewFields, { type InterviewRow } from './InterviewFields.tsx'
import './applications.css'

/** What the form sends. When editing, the status is the saved one. */
export type NewApplication = ApplicationData & { status: ApplicationStatus }

type Values = {
  [Field in Exclude<
    keyof NewApplication,
    'interviewDates' | 'jobType' | 'status'
  >]: string
} & {
  jobType: JobType | ''
  status: ApplicationStatus
}

const EMPTY_FORM: Values = {
  company: '',
  position: '',
  jobType: '',
  status: 'APPLIED',
  applicationDate: '',
  deadline: '',
  link: '',
  location: '',
  contactPerson: '',
  salary: '',
  documents: '',
}

function savedValues(application: Application): Values {
  return {
    company: application.company,
    position: application.position,
    jobType: application.jobType,
    status: application.status,
    applicationDate: application.applicationDate ?? '',
    deadline: application.deadline ?? '',
    link: application.link ?? '',
    location: application.location ?? '',
    contactPerson: application.contactPerson ?? '',
    salary: application.salary ?? '',
    documents: application.documents ?? '',
  }
}

function savedInterviews(application: Application): InterviewRow[] {
  return application.interviewDates.map(({ date, time }, index) => ({
    key: index,
    date,
    time: time ?? '',
  }))
}

// This and `findPartlyFilled` are the only checks on this side. All other rules
// and their messages come from the server, so that they exist once (design D6).
function findEmptyFields(values: Values, dateNeeded: boolean): FieldErrors {
  const required: (keyof Values)[] = ['company', 'position', 'jobType']
  if (dateNeeded) {
    required.push('applicationDate')
  }
  return Object.fromEntries(
    required
      .filter((name) => values[name].trim() === '')
      .map((name) => [name, ['This field is required.']]),
  )
}

// The value of a date or time that is only partly filled in is an empty text, so
// the server could not notice it. Only the browser knows.
function findPartlyFilled(form: HTMLFormElement): FieldErrors {
  return Object.fromEntries(
    [...form.querySelectorAll('input')]
      .filter((input) => input.validity.badInput)
      .map(({ name, type }) => [
        name,
        [type === 'time' ? 'Enter a valid time.' : 'Enter a valid date.'],
      ]),
  )
}

type ApplicationFormProps = {
  /**
   * The saved application to edit. The form then has no status, which is
   * changed only on the details page. Without it, the form is for a new one.
   */
  application?: Application
  /**
   * Sends the data. The form shows the errors of the result; what happens
   * after a success is up to the page.
   */
  onSave: (application: NewApplication) => Promise<RequestResult<unknown>>
  onCancel: () => void
}

/** The form with all fields of an application. */
function ApplicationForm({
  application,
  onSave,
  onCancel,
}: ApplicationFormProps) {
  const formRef = useRef<HTMLFormElement>(null)
  const [values, setValues] = useState(() =>
    application ? savedValues(application) : EMPTY_FORM,
  )
  const [interviews, setInterviews] = useState(() =>
    application ? savedInterviews(application) : [],
  )
  const [wrongInterviews, setWrongInterviews] = useState<number[]>([])
  const [errors, setErrors] = useState<FieldErrors>({})
  const [message, setMessage] = useState<string>()
  const [busy, setBusy] = useState(false)

  // Every new application needs a date, except a wish (design D6).
  const dateNeeded = application
    ? needsApplicationDate(application.status)
    : values.status !== 'WISHLIST'

  // Every refused save sets a new `errors` object, so this also runs when the
  // same field is wrong twice in a row.
  useEffect(() => {
    formRef.current
      ?.querySelector<HTMLElement>('[aria-invalid="true"]')
      ?.focus()
  }, [errors])

  function handleChange(
    event: ChangeEvent<HTMLInputElement | HTMLSelectElement>,
  ) {
    const { name, value } = event.target
    setValues((current) => ({ ...current, [name]: value }))
  }

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    setMessage(undefined)

    // In this order: a partly filled required date is not "empty".
    const wrongFields = {
      ...findEmptyFields(values, dateNeeded),
      ...findPartlyFilled(event.currentTarget),
    }
    setErrors(wrongFields)
    if (Object.keys(wrongFields).length > 0) {
      return
    }

    // A row that was added and never filled in is not an interview.
    const filledRows = interviews.filter(({ date, time }) => date || time)

    setBusy(true)
    const result = await onSave({
      company: values.company,
      position: values.position,
      jobType: values.jobType as JobType, // not empty, see the check above
      status: values.status,
      applicationDate: values.applicationDate || null,
      interviewDates: filledRows.map(({ date, time }) => ({
        date,
        time: time || null,
      })),
      deadline: values.deadline || null,
      link: values.link || null,
      location: values.location || null,
      contactPerson: values.contactPerson || null,
      salary: values.salary || null,
      documents: values.documents || null,
    })
    setBusy(false)

    if ('errors' in result) {
      // The server does not say which interview is wrong. A row without a date
      // surely is; without such a row it can be any of them.
      const withoutDate = filledRows.filter(({ date }) => !date)
      const wrongRows = withoutDate.length > 0 ? withoutDate : filledRows
      setWrongInterviews(wrongRows.map(({ key }) => key))
      setErrors(result.errors)
    } else if ('error' in result) {
      setMessage(errorMessage(result.error))
    }
  }

  const field = (name: keyof Values) => ({
    name,
    value: values[name],
    onChange: handleChange,
    errors: errors[name],
  })

  return (
    // noValidate: our own messages instead of the browser's.
    <form ref={formRef} onSubmit={handleSubmit} noValidate>
      <TextField label="Company" required {...field('company')} />
      <TextField label="Position" required {...field('position')} />
      <SelectField
        label="Job type"
        required
        options={JOB_TYPE_NAMES}
        placeholder="Please choose"
        {...field('jobType')}
      />
      {!application && (
        <SelectField
          label="Status"
          required
          options={STATUS_NAMES}
          {...field('status')}
        />
      )}
      <TextField
        label={dateNeeded ? 'Application date' : 'Application date (optional)'}
        type="date"
        required={dateNeeded}
        {...field('applicationDate')}
      />
      <InterviewFields
        rows={interviews}
        onChange={setInterviews}
        errors={errors}
        wrongKeys={wrongInterviews}
      />
      <TextField label="Deadline" type="date" {...field('deadline')} />
      <TextField label="Link" type="url" {...field('link')} />
      <TextField label="Location" {...field('location')} />
      <TextField label="Contact person" {...field('contactPerson')} />
      <TextField label="Salary" {...field('salary')} />
      <TextField
        label="Documents"
        help='Write only the names, for example "CV v3, cover letter".'
        {...field('documents')}
      />
      <PageMessage kind="error" message={message} />
      <div className="form-buttons">
        <button type="submit" disabled={busy}>
          Save
        </button>
        <button
          type="button"
          className="button-secondary"
          disabled={busy}
          onClick={onCancel}
        >
          Cancel
        </button>
      </div>
    </form>
  )
}

export default ApplicationForm
