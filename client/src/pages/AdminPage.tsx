import { useOutletContext } from 'react-router'
import LogoutButton from '../session/LogoutButton.tsx'
import type { SessionInfo } from '../session/session.ts'

// Placeholder. The real content comes with a later change.
function AdminPage() {
  const { username } = useOutletContext<SessionInfo>()

  return (
    <>
      <h1>Administrator area</h1>
      <p>
        You are logged in as <strong>{username}</strong>.
      </p>
      <p className="muted">The tools for Administrators will be here soon.</p>
      <LogoutButton />
    </>
  )
}

export default AdminPage
