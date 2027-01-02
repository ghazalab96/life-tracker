import { useOutletContext } from 'react-router'
import LogoutButton from '../session/LogoutButton.tsx'
import type { SessionInfo } from '../session/session.ts'

// Placeholder. The real content comes with the trackers.
function HomePage() {
  const { username } = useOutletContext<SessionInfo>()

  return (
    <>
      <h1>Home</h1>
      <p>
        You are logged in as <strong>{username}</strong>.
      </p>
      <p className="muted">Your trackers will be here soon.</p>
      <LogoutButton />
    </>
  )
}

export default HomePage
