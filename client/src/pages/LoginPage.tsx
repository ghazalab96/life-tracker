import { Link } from 'react-router'

// Placeholder. Logging in comes with a later change; this page only offers
// the links that registration and email verification need.
function LoginPage() {
  return (
    <>
      <h1>Log in</h1>
      <p className="muted">Logging in is not available yet.</p>
      <p>
        <Link className="button" to="/register">
          Sign up
        </Link>
      </p>
      <p>
        <Link to="/verify-email/resend">Send a new verification link</Link>
      </p>
    </>
  )
}

export default LoginPage
