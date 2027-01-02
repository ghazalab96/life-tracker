import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { postJson } from '../api/postJson.ts'
import PageMessage from '../components/PageMessage.tsx'

type Status = 'busy' | 'verified' | 'refused' | 'failed'

const MESSAGES: Record<Status, string> = {
  busy: 'Verifying your email…',
  verified: 'Your email is verified. You can now log in.',
  refused: 'This link has expired or was already used.',
  failed: 'Something went wrong. Please try again later.',
}

/** The page that the link in the verification email opens. */
function VerifyEmailPage() {
  const token = useSearchParams()[0].get('token')
  const requested = useRef(false)
  const [status, setStatus] = useState<Status>(token ? 'busy' : 'refused')

  useEffect(() => {
    // A token works only once, and React Strict Mode runs effects twice. A
    // second request would be refused and hide the success of the first.
    if (!token || requested.current) {
      return
    }
    requested.current = true

    async function verify() {
      const result = await postJson('/api/auth/verify-email', { token })

      if ('data' in result) {
        setStatus('verified')
      } else if ('error' in result && result.error === 'invalid_token') {
        setStatus('refused')
      } else {
        setStatus('failed')
      }
    }
    void verify()
  }, [token])

  const isError = status === 'refused' || status === 'failed'

  return (
    <>
      <h1>Verify your email</h1>
      <PageMessage
        kind={isError ? 'error' : 'info'}
        message={MESSAGES[status]}
      />
      {status === 'verified' && (
        <p>
          <Link className="button" to="/login">
            Go to the login page
          </Link>
        </p>
      )}
      {status === 'refused' && (
        <p>
          <Link className="button" to="/verify-email/resend">
            Send a new link
          </Link>
        </p>
      )}
    </>
  )
}

export default VerifyEmailPage
