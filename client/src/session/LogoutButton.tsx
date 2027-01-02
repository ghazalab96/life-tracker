import { useState } from 'react'
import { useNavigate } from 'react-router'
import { postJson } from '../api/postJson.ts'
import PageMessage from '../components/PageMessage.tsx'
import { toLogin } from './session.ts'

/** Ends the login on this device and opens the login page. */
function LogoutButton() {
  const navigate = useNavigate()
  const [failed, setFailed] = useState(false)
  const [busy, setBusy] = useState(false)

  async function handleClick() {
    setFailed(false)
    setBusy(true)
    const result = await postJson('/api/auth/logout', {})
    setBusy(false)

    if ('data' in result) {
      navigate('/login', { replace: true })
      return
    }

    const login = 'error' in result && toLogin(result.error)
    if (login) {
      navigate(login.to, login)
    } else {
      setFailed(true)
    }
  }

  return (
    <>
      <PageMessage
        kind="error"
        message={
          failed ? 'Something went wrong. Please try again later.' : undefined
        }
      />
      <button type="button" disabled={busy} onClick={handleClick}>
        Log out
      </button>
    </>
  )
}

export default LogoutButton
