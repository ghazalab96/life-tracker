import { useEffect, useState } from 'react'
import { Link, Navigate, useOutletContext } from 'react-router'
import { getJson } from '../api/getJson.ts'
import type { RequestResult } from '../api/request.ts'
import PageMessage from '../components/PageMessage.tsx'
import LogoutButton from '../session/LogoutButton.tsx'
import { toLogin, type SessionInfo } from '../session/session.ts'
import NewTracker from '../trackers/NewTracker.tsx'
import type { Tracker } from '../trackers/tracker.ts'
import '../trackers/trackers.css'

const NO_PERMISSION = 'You can only look at this tracker.'
const FAILED = 'Something went wrong. Please try again later.'

type TrackerList = { trackers: Tracker[] }

function errorMessage(result: RequestResult<TrackerList>): string | undefined {
  if ('data' in result) {
    return undefined
  }
  return 'error' in result && result.error === 'no_permission'
    ? NO_PERMISSION
    : FAILED
}

/** The start page of a User, with the list of their trackers. */
function HomePage() {
  const { username } = useOutletContext<SessionInfo>()
  const [result, setResult] = useState<RequestResult<TrackerList>>()
  // A higher number loads the list again.
  const [loadCount, setLoadCount] = useState(0)

  useEffect(() => {
    let outdated = false

    async function loadTrackers() {
      const answer = await getJson<TrackerList>('/api/trackers')
      if (!outdated) {
        setResult(answer)
      }
    }
    void loadTrackers()

    return () => {
      outdated = true
    }
  }, [loadCount])

  function handleCreated(tracker: Tracker) {
    if (result && 'data' in result) {
      // The list is oldest first, so the new tracker is the last one.
      setResult({ data: { trackers: [...result.data.trackers, tracker] } })
    } else {
      // Without a list, the new tracker alone would look like all trackers.
      setLoadCount(loadCount + 1)
    }
  }

  const login = result && 'error' in result && toLogin(result.error)
  if (login) {
    return <Navigate {...login} />
  }

  const trackers = result && 'data' in result ? result.data.trackers : undefined

  return (
    <>
      <h1>Home</h1>
      <p>
        You are logged in as <strong>{username}</strong>.
      </p>
      <section className="trackers">
        <h2>Your trackers</h2>
        <PageMessage kind="error" message={result && errorMessage(result)} />
        {trackers?.length === 0 && (
          <p className="muted">You have no trackers yet.</p>
        )}
        {trackers && trackers.length > 0 && (
          // Safari needs the role: without bullets it does not announce a list.
          <ul className="tracker-list" role="list">
            {trackers.map(({ id, name }) => (
              <li key={id}>
                <Link className="tracker-card" to={`/trackers/${id}`}>
                  <span className="tracker-name">{name}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
        <NewTracker onCreated={handleCreated} />
      </section>
      <LogoutButton />
    </>
  )
}

export default HomePage
