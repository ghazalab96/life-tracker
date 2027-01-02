import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type SubmitEvent,
} from 'react'
import { useNavigate } from 'react-router'
import { postJson, type FieldErrors } from '../api/postJson.ts'
import PageMessage from '../components/PageMessage.tsx'
import TextField from '../components/TextField.tsx'
import type { Registration } from './RegisterDonePage.tsx'

const EMPTY_FORM = {
  username: '',
  email: '',
  password: '',
  passwordConfirmation: '',
}

// The only check on this side. All other rules and their messages come from
// the server, so that they exist once (design D6).
function findEmptyFields(values: typeof EMPTY_FORM): FieldErrors {
  return Object.fromEntries(
    Object.entries(values)
      .filter(([, value]) => value === '')
      .map(([name]) => [name, ['This field is required.']]),
  )
}

function RegisterPage() {
  const navigate = useNavigate()
  const formRef = useRef<HTMLFormElement>(null)
  const [values, setValues] = useState(EMPTY_FORM)
  const [errors, setErrors] = useState<FieldErrors>({})
  const [message, setMessage] = useState<string>()
  const [busy, setBusy] = useState(false)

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
    setMessage(undefined)

    const emptyFields = findEmptyFields(values)
    setErrors(emptyFields)
    if (Object.keys(emptyFields).length > 0) {
      return
    }

    setBusy(true)
    const result = await postJson<Registration>('/api/auth/register', values)
    setBusy(false)

    if ('data' in result) {
      const { email, emailSent } = result.data
      navigate('/register/done', { state: { email, emailSent } })
    } else if ('errors' in result) {
      setErrors(result.errors)
      setValues((current) => ({
        ...current,
        password: '',
        passwordConfirmation: '',
      }))
    } else if (result.error === 'too_many_attempts') {
      setMessage('Too many attempts. Please try again in a minute.')
    } else {
      setMessage('Something went wrong. Please try again later.')
    }
  }

  return (
    <>
      <h1>Sign up</h1>
      {/* noValidate: our own messages instead of the browser's. */}
      <form ref={formRef} onSubmit={handleSubmit} noValidate>
        <TextField
          label="Username"
          name="username"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          required
          value={values.username}
          onChange={handleChange}
          errors={errors.username}
        />
        <TextField
          label="Email"
          name="email"
          type="email"
          autoComplete="email"
          required
          value={values.email}
          onChange={handleChange}
          errors={errors.email}
        />
        <TextField
          label="Password"
          name="password"
          type="password"
          autoComplete="new-password"
          required
          value={values.password}
          onChange={handleChange}
          errors={errors.password}
        />
        <TextField
          label="Confirm password"
          name="passwordConfirmation"
          type="password"
          autoComplete="new-password"
          required
          value={values.passwordConfirmation}
          onChange={handleChange}
          errors={errors.passwordConfirmation}
        />
        <PageMessage kind="error" message={message} />
        <button type="submit" disabled={busy}>
          Sign up
        </button>
      </form>
    </>
  )
}

export default RegisterPage
