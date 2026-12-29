import { Link, Navigate, useLocation } from 'react-router'
import PageMessage from '../components/PageMessage.tsx'

/** What the register page passes on, from the server's 201 answer. */
export type Registration = {
  email: string
  emailSent: boolean
}

function RegisterDonePage() {
  const registration = useLocation().state as Registration | null

  // Opened directly, without registering first.
  if (!registration) {
    return <Navigate to="/register" replace />
  }

  if (!registration.emailSent) {
    return (
      <>
        <h1>Account created</h1>
        <PageMessage
          kind="error"
          message="We could not send the verification email. Please try again later."
        />
        <p>
          <Link className="button" to="/verify-email/resend">
            Send a new link
          </Link>
        </p>
      </>
    )
  }

  return (
    <>
      <h1>Check your email</h1>
      <p>
        We sent a verification link to <strong>{registration.email}</strong>.
      </p>
      <p className="muted">The link is valid for 24 hours.</p>
    </>
  )
}

export default RegisterDonePage
