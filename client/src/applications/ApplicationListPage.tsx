import { useEffect, useState } from 'react'
import { Link, Navigate, useParams } from 'react-router'
import { getJson } from '../api/getJson.ts'
import { REQUEST_FAILED, type RequestResult } from '../api/request.ts'
import PageMessage from '../components/PageMessage.tsx'
import { toLogin } from '../session/session.ts'
import { canEdit, type Tracker } from '../trackers/tracker.ts'
import {
  JOB_TYPE_NAMES,
  STATUS_NAMES,
  type ApplicationSummary,
} from './application.ts'
import { errorMessage } from './errorMessage.ts'
import ProgressBar from './ProgressBar.tsx'
import './applications.css'

type PageResult =
  | { tracker: Tracker; applications: ApplicationSummary[] }
  | { error: string }

/** The applications of one tracker, newest first as the server sends them. */
function ApplicationListPage() {
  const { trackerId = '' } = useParams()
  const [loaded, setLoaded] = useState<{ trackerId: string; result: PageResult }>()

  useEffect(() => {
    let outdated = false

    async function load() {
      const result = await loadPage(trackerId)
      if (!outdated) {
        setLoaded({ trackerId, result })
      }
    }
    void load()

    return () => {
      outdated = true
    }
  }, [trackerId])

  // The page stays mounted when only the id in the address changes. Never show
  // the old tracker under the new address.
  const result = loaded?.trackerId === trackerId ? loaded.result : undefined
  const error = result && 'error' in result ? result.error : undefined

  const login = error && toLogin(error)
  if (login) {
    return <Navigate {...login} />
  }

  return (
    <>
      <PageMessage kind="error" message={error && errorMessage(error)} />
      {result && 'tracker' in result && (
        <>
          <h1>{result.tracker.name}</h1>
          {canEdit(result.tracker.role) && (
            <Link
              className="button"
              to={`/trackers/${result.tracker.id}/applications/new`}
            >
              Add application
            </Link>
          )}
          <ApplicationList
            trackerId={result.tracker.id}
            applications={result.applications}
          />
        </>
      )}
      {result && (
        <p>
          <Link to="/home">Back to home</Link>
        </p>
      )}
    </>
  )
}

type ApplicationListProps = {
  trackerId: number
  applications: ApplicationSummary[]
}

function ApplicationList({ trackerId, applications }: ApplicationListProps) {
  if (applications.length === 0) {
    return <p className="application-list muted">No applications yet.</p>
  }

  return (
    <ul className="application-list">
      {applications.map((application) => (
        <li className="application-item" key={application.id}>
          <Link to={`/trackers/${trackerId}/applications/${application.id}`}>
            {application.company}
          </Link>
          <p>{application.position}</p>
          <p className="muted">{JOB_TYPE_NAMES[application.jobType]}</p>
          <p>{STATUS_NAMES[application.status]}</p>
          <ProgressBar progress={application.progress} />
        </li>
      ))}
    </ul>
  )
}

async function loadPage(trackerId: string): Promise<PageResult> {
  const url = `/api/trackers/${encodeURIComponent(trackerId)}`
  const [tracker, list] = await Promise.all([
    getJson<Tracker>(url),
    getJson<{ applications: ApplicationSummary[] }>(`${url}/applications`),
  ])

  if ('data' in tracker && 'data' in list) {
    return { tracker: tracker.data, applications: list.data.applications }
  }
  return { error: mainError([tracker, list]) }
}

// The server reports a time-out only once. The request next to it can already
// get `not_logged_in`, so the time-out comes first here.
const ERROR_ORDER = [
  'session_expired',
  'not_logged_in',
  'not_found',
  'no_permission',
]

/** The one error to show when two requests can fail in different ways. */
function mainError(results: RequestResult<unknown>[]): string {
  const errors = results.map((result) => 'error' in result && result.error)
  return ERROR_ORDER.find((code) => errors.includes(code)) ?? REQUEST_FAILED
}

export default ApplicationListPage
