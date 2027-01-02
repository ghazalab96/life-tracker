import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type SubmitEvent,
} from 'react'
import { Link, Navigate, useLocation } from 'react-router'
import { getJson } from '../api/getJson.ts'
import { postJson, type FieldErrors } from '../api/postJson.ts'
import PageMessage from '../components/PageMessage.tsx'
import TextField from '../components/TextField.tsx'
import {
  homePath,
  type LoginState,
  type SessionInfo,
} from '../session/session.ts'

const EMPTY_FORM = { nameOrEmail: '', password: '' }

const TIMED_OUT = 'Time out. Please log in again.'
const FAILED = 'Something went wrong. Please try again later.'

// The server sends codes; every other code gets the text `FAILED`.
const REFUSALS: Record<string, string> = {
  wrong_credentials: 'Wrong username, email or password.',
  account_banned: 'Your account is banned. You cannot log in.',
  email_not_verified: 'Please verify your email first.',
  too_many_attempts: 'Too many attempts. Please try again in a minute.',
}

function findEmptyFields(values: typeof EMPTY_FORM): FieldErrors {
  return Object.fromEntries(
    Object.entries(values)
      .filter(([, value]) => value === '')
      .map(([name]) => [name, ['This field is required.']]),
  )
}

function LoginPage() {
  const locationState = useLocation().state as LoginState | null
  const formRef = useRef<HTMLFormElement>(null)
  const passwordRef = useRef<HTMLInputElement>(null)
  const sessionRequested = useRef(false)
  const [values, setValues] = useState(EMPTY_FORM)
  const [errors, setErrors] = useState<FieldErrors>({})
  const [refusal, setRefusal] = useState<string>()
  const [timedOut, setTimedOut] = useState(locationState?.timedOut ?? false)
  const [busy, setBusy] = useState(false)
  const [session, setSession] = useState<SessionInfo>()

  // The form does not wait for this answer, so a slow server does not block
  // the login.
  useEffect(() => {
    // React Strict Mode runs effects twice; one request is enough.
    if (sessionRequested.current) {
      return
    }
    sessionRequested.current = true

    async function findSession() {
      const result = await getJson<SessionInfo>('/api/auth/session')

      if ('data' in result) {
        setSession(result.data)
      } else if ('error' in result && result.error === 'session_expired') {
        setTimedOut(true)
      }
    }
    void findSession()
  }, [])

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
    setRefusal(undefined)
    setTimedOut(false)

    const emptyFields = findEmptyFields(values)
    setErrors(emptyFields)
    if (Object.keys(emptyFields).length > 0) {
      return
    }

    setBusy(true)
    const result = await postJson<SessionInfo>('/api/auth/login', values)
    setBusy(false)

    if ('data' in result) {
      setSession(result.data)
      return
    }

    setValues((current) => ({ ...current, password: '' }))
    if ('errors' in result) {
      setErrors(result.errors)
    } else {
      setRefusal(result.error)
      passwordRef.current?.focus()
    }
  }

  // Logged in just now, or already before the page opened.
  if (session) {
    return <Navigate to={homePath(session.role)} replace />
  }

  return (
    <>
      <h1>Log in</h1>
      {/* noValidate: our own messages instead of the browser's. */}
      <form ref={formRef} onSubmit={handleSubmit} noValidate>
        <TextField
          label="Username or email"
          name="nameOrEmail"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          required
          value={values.nameOrEmail}
          onChange={handleChange}
          errors={errors.nameOrEmail}
        />
        <TextField
          ref={passwordRef}
          label="Password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          value={values.password}
          onChange={handleChange}
          errors={errors.password}
        />
        {refusal ? (
          <PageMessage kind="error" message={REFUSALS[refusal] ?? FAILED} />
        ) : (
          <PageMessage message={timedOut ? TIMED_OUT : undefined} />
        )}
        {refusal === 'email_not_verified' && (
          <p>
            <Link to="/verify-email/resend">Send a new link</Link>
          </p>
        )}
        <button type="submit" disabled={busy}>
          Log in
        </button>
      </form>
      <p>
        <Link to="/forgot-password">Forgot password</Link>
      </p>
      <p>
        No account yet? <Link to="/register">Sign up</Link>
      </p>
      <p>
        <Link to="/verify-email/resend">Send a new verification link</Link>
      </p>
    </>
  )
}

export default LoginPage
