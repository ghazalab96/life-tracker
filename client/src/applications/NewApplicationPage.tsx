import { useEffect, useState } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router'
import { getJson } from '../api/getJson.ts'
import { postJson } from '../api/postJson.ts'
import { REQUEST_FAILED, type RequestResult } from '../api/request.ts'
import PageMessage from '../components/PageMessage.tsx'
import { toLogin } from '../session/session.ts'
import { canEdit, type Tracker } from '../trackers/tracker.ts'
import type { Application } from './application.ts'
import ApplicationForm, { type NewApplication } from './ApplicationForm.tsx'
import { errorMessage } from './errorMessage.ts'

/** Why the form cannot be shown, or `undefined` if it can. */
function findError(result: RequestResult<Tracker>): string | undefined {
  if ('data' in result) {
    return canEdit(result.data.role) ? undefined : 'no_permission'
  }
  return 'error' in result ? result.error : REQUEST_FAILED
}

/** The form for a new application. Saving opens the list of the tracker. */
function NewApplicationPage() {
  const { trackerId = '' } = useParams()
  const navigate = useNavigate()
  const [loaded, setLoaded] = useState<{ trackerId: string; error?: string }>()

  const url = `/api/trackers/${encodeURIComponent(trackerId)}`
  const listPath = `/trackers/${encodeURIComponent(trackerId)}`

  useEffect(() => {
    let outdated = false

    // The role decides whether to show the form at all.
    async function load() {
      const result = await getJson<Tracker>(url)
      if (!outdated) {
        setLoaded({ trackerId, error: findError(result) })
      }
    }
    void load()

    return () => {
      outdated = true
    }
  }, [trackerId, url])

  async function save(application: NewApplication) {
    const result = await postJson<Application>(
      `${url}/applications`,
      application,
    )

    if ('data' in result) {
      navigate(listPath)
    } else if ('error' in result) {
      const login = toLogin(result.error)
      if (login) {
        navigate(login.to, login)
      } else if (result.error === 'not_found') {
        // The tracker is gone, or the person is no longer a member.
        setLoaded({ trackerId, error: result.error })
      }
    }
    return result
  }

  // Nothing is known about a tracker until its own answer is there.
  const isLoaded = loaded?.trackerId === trackerId
  const error = isLoaded ? loaded.error : undefined

  const login = error && toLogin(error)
  if (login) {
    return <Navigate {...login} />
  }

  return (
    <>
      <PageMessage kind="error" message={error && errorMessage(error)} />
      {isLoaded && !error && (
        <>
          <h1>Add application</h1>
          <ApplicationForm onSave={save} onCancel={() => navigate(listPath)} />
        </>
      )}
      {error && (
        <p>
          {error === 'not_found' ? (
            <Link to="/home">Back to home</Link>
          ) : (
            <Link to={listPath}>Back to the list</Link>
          )}
        </p>
      )}
    </>
  )
}

export default NewApplicationPage
