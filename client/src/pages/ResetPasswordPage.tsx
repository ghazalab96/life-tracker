import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type SubmitEvent,
} from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { postJson, type FieldErrors } from '../api/postJson.ts'
import PageMessage from '../components/PageMessage.tsx'
import TextField from '../components/TextField.tsx'

type Status = 'checking' | 'form' | 'refused' | 'failed'

const FAILED = 'Something went wrong. Please try again later.'

const MESSAGES: Record<Status, string | undefined> = {
  checking: 'Checking your link…',
  form: undefined,
  refused: 'This link has expired or was already used.',
  failed: FAILED,
}

const EMPTY_FORM = { password: '', passwordConfirmation: '' }

// The only check on this side. The password rule and its messages come from
// the server, so that they exist once.
function findEmptyFields(values: typeof EMPTY_FORM): FieldErrors {
  return Object.fromEntries(
    Object.entries(values)
      .filter(([, value]) => value === '')
      .map(([name]) => [name, ['This field is required.']]),
  )
}

/** The page that the link in the "Set a new password" email opens. */
function ResetPasswordPage() {
  const token = useSearchParams()[0].get('token')
  const navigate = useNavigate()
  const checkRequested = useRef(false)
  const formRef = useRef<HTMLFormElement>(null)
  const [status, setStatus] = useState<Status>(token ? 'checking' : 'refused')
  const [values, setValues] = useState(EMPTY_FORM)
  const [errors, setErrors] = useState<FieldErrors>({})
  const [formMessage, setFormMessage] = useState<string>()
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    // React Strict Mode runs effects twice; one request is enough.
    if (!token || checkRequested.current) {
      return
    }
    checkRequested.current = true

    async function checkLink() {
      const result = await postJson('/api/auth/check-reset-link', { token })

      if ('data' in result) {
        setStatus('form')
      } else if ('error' in result && result.error === 'invalid_token') {
        setStatus('refused')
      } else {
        setStatus('failed')
      }
    }
    void checkLink()
  }, [token])

  // Every refused submit sets a new `errors` object, so this also runs when
  // the same field is wrong twice in a row.
  useEffect(() => {
    formRef.current
      ?.querySelector<HTMLInputElement>('input[aria-invalid="true"]')
      ?.focus()
  }, [errors])

  function handleChange(event: ChangeEvent<HTMLInputElement>) {
    const { name, value } = event.target
    setValues((current) => ({ ...current, [name]: value }))
  }

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    setFormMessage(undefined)

    const emptyFields = findEmptyFields(values)
    setErrors(emptyFields)
    if (Object.keys(emptyFields).length > 0) {
      return
    }

    setBusy(true)
    const result = await postJson('/api/auth/reset-password', {
      token,
      ...values,
    })
    setBusy(false)

    if ('data' in result) {
      // `replace`: the back button must not lead to the used link.
      navigate('/login', { replace: true })
    } else if ('errors' in result) {
      setErrors(result.errors)
      setValues(EMPTY_FORM)
    } else if (result.error === 'invalid_token') {
      // The link expired or was used while the form was open.
      setStatus('refused')
    } else {
      setFormMessage(FAILED)
    }
  }

  const isError = status === 'refused' || status === 'failed'

  return (
    <>
      <h1>Set a new password</h1>
      {/* Stays on the page in every state, so that changes are announced. */}
      <PageMessage
        kind={isError ? 'error' : 'info'}
        message={MESSAGES[status]}
      />
      {status === 'form' && (
        // noValidate: our own messages instead of the browser's.
        <form ref={formRef} onSubmit={handleSubmit} noValidate>
          <TextField
            label="New password"
            name="password"
            type="password"
            autoComplete="new-password"
            required
            value={values.password}
            onChange={handleChange}
            errors={errors.password}
          />
          <TextField
            label="Confirm new password"
            name="passwordConfirmation"
            type="password"
            autoComplete="new-password"
            required
            value={values.passwordConfirmation}
            onChange={handleChange}
            errors={errors.passwordConfirmation}
          />
          <PageMessage kind="error" message={formMessage} />
          <button type="submit" disabled={busy}>
            Save password
          </button>
        </form>
      )}
      {status === 'refused' && (
        <p>
          <Link className="button" to="/forgot-password">
            Send a new link
          </Link>
        </p>
      )}
    </>
  )
}

export default ResetPasswordPage
