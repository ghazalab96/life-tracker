import { useEffect, useRef, useState, type SubmitEvent } from 'react'
import { postJson } from '../api/postJson.ts'
import PageMessage from '../components/PageMessage.tsx'
import TextField from '../components/TextField.tsx'

type Message = { kind: 'info' | 'error'; message: string }

// The same text for every email, so that it does not reveal accounts.
const SENT: Message = {
  kind: 'info',
  message: 'If an unverified account uses this email, we sent a new link to it.',
}
const NOT_SENT: Message = {
  kind: 'error',
  message: 'We could not send the verification email. Please try again later.',
}
const TOO_MANY: Message = {
  kind: 'error',
  message: 'Too many attempts. Please try again in a minute.',
}
const FAILED: Message = {
  kind: 'error',
  message: 'Something went wrong. Please try again later.',
}

function ResendVerificationPage() {
  const inputRef = useRef<HTMLInputElement>(null)
  const [email, setEmail] = useState('')
  const [errors, setErrors] = useState<string[]>([])
  const [message, setMessage] = useState<Message>()
  const [busy, setBusy] = useState(false)

  // Every refused submit sets a new `errors` array, so this also runs when
  // the field is wrong twice in a row.
  useEffect(() => {
    if (errors.length > 0) {
      inputRef.current?.focus()
    }
  }, [errors])

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    setMessage(undefined)

    if (email === '') {
      setErrors(['This field is required.'])
      return
    }
    setErrors([])

    setBusy(true)
    const result = await postJson('/api/auth/verification-email', { email })
    setBusy(false)

    if ('data' in result) {
      setMessage(SENT)
    } else if ('errors' in result && result.errors.email) {
      setErrors(result.errors.email)
    } else if ('error' in result && result.error === 'email_not_sent') {
      setMessage(NOT_SENT)
    } else if ('error' in result && result.error === 'too_many_attempts') {
      setMessage(TOO_MANY)
    } else {
      setMessage(FAILED)
    }
  }

  return (
    <>
      <h1>Send a new link</h1>
      <p className="muted">
        Enter the email address you signed up with. The new link is valid for 24
        hours.
      </p>
      {/* noValidate: our own messages instead of the browser's. */}
      <form onSubmit={handleSubmit} noValidate>
        <TextField
          ref={inputRef}
          label="Email"
          name="email"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          errors={errors}
        />
        <PageMessage {...message} />
        <button type="submit" disabled={busy}>
          Send a new link
        </button>
      </form>
    </>
  )
}

export default ResendVerificationPage
