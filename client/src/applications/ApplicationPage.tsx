import type { ReactNode } from 'react'
import { Link, Navigate, useNavigate } from 'react-router'
import { deleteJson } from '../api/deleteJson.ts'
import { putJson } from '../api/putJson.ts'
import PageMessage from '../components/PageMessage.tsx'
import { toLogin } from '../session/session.ts'
import { canEdit } from '../trackers/tracker.ts'
import { JOB_TYPE_NAMES, STATUS_NAMES, type Application } from './application.ts'
import BackLink from './BackLink.tsx'
import ChangeStatus, { type StatusChange } from './ChangeStatus.tsx'
import DeleteApplication from './DeleteApplication.tsx'
import { errorMessage } from './errorMessage.ts'
import { formatDay, formatLocalDay } from './formatDate.ts'
import ProgressBar from './ProgressBar.tsx'
import { useApplication } from './useApplication.ts'
import './applications.css'

/** The details of one application. */
function ApplicationPage() {
  const { listPath, detailsPath, url, result, showApplication, handleError } =
    useApplication()
  const navigate = useNavigate()

  async function changeStatus(change: StatusChange) {
    const answer = await putJson<Application>(`${url}/status`, change)
    if ('data' in answer) {
      showApplication(answer.data)
    } else if ('error' in answer) {
      handleError(answer.error)
    }
    return answer
  }

  async function deleteApplication() {
    const answer = await deleteJson(url)
    if ('data' in answer) {
      // `replace`: the back button must not open a deleted application.
      navigate(listPath, { replace: true })
    } else if ('error' in answer) {
      handleError(answer.error)
    }
    return answer
  }

  const error = result && 'error' in result ? result.error : undefined

  const login = error && toLogin(error)
  if (login) {
    return <Navigate {...login} />
  }

  return (
    <>
      <PageMessage kind="error" message={error && errorMessage(error)} />
      {result && 'application' in result && (
        <>
          <h1>{result.application.company}</h1>
          <p>{result.application.position}</p>
          <ApplicationDetails application={result.application} />
          {canEdit(result.tracker.role) && (
            <>
              {/* `replace` here and on the way back: otherwise the details would
                  be in the browser history twice, and after deleting the
                  application the back button would still open them. */}
              <Link className="button" to={`${detailsPath}/edit`} replace>
                Edit
              </Link>
              <ChangeStatus
                key={url}
                application={result.application}
                onSave={changeStatus}
              />
            </>
          )}
          <StatusHistory history={result.application.statusHistory} />
          {canEdit(result.tracker.role) && (
            <DeleteApplication key={url} onDelete={deleteApplication} />
          )}
        </>
      )}
      {result && <BackLink listPath={listPath} error={error} />}
    </>
  )
}

function ApplicationDetails({ application }: { application: Application }) {
  const { applicationDate, interviewDates, deadline, link } = application

  return (
    <>
      <dl className="application-details">
        <Detail name="Job type">{JOB_TYPE_NAMES[application.jobType]}</Detail>
        <Detail name="Status">{STATUS_NAMES[application.status]}</Detail>
        <Detail name="Application date">
          {applicationDate && formatDay(applicationDate)}
        </Detail>
        <Detail name="Interviews">
          {interviewDates.length > 0 && (
            <ul>
              {interviewDates.map(({ date, time }, index) => (
                // Two interviews can be at the same time; the list never changes
                // its order.
                <li key={index}>
                  {formatDay(date)}
                  {time && `, ${time}`}
                </li>
              ))}
            </ul>
          )}
        </Detail>
        <Detail name="Deadline">{deadline && formatDay(deadline)}</Detail>
        <Detail name="Link">
          {link && (
            <a href={link} target="_blank" rel="noopener noreferrer">
              {link}
            </a>
          )}
        </Detail>
        <Detail name="Location">{application.location}</Detail>
        <Detail name="Contact person">{application.contactPerson}</Detail>
        <Detail name="Salary">{application.salary}</Detail>
        <Detail name="Documents">{application.documents}</Detail>
      </dl>
      <ProgressBar progress={application.progress} />
    </>
  )
}

/** One field with its name. Nothing at all if the field has no value. */
function Detail({ name, children }: { name: string; children: ReactNode }) {
  if (!children) {
    return null
  }
  return (
    <div>
      <dt>{name}</dt>
      <dd>{children}</dd>
    </div>
  )
}

type StatusHistoryProps = { history: Application['statusHistory'] }

/** All changes of the status, newest first as the server sends them. */
function StatusHistory({ history }: StatusHistoryProps) {
  return (
    <section className="status-history">
      <h2 id="status-history">Status history</h2>
      <ol aria-labelledby="status-history">
        {history.map(({ status, changedAt }, index) => (
          // Counted from the oldest entry, so that a key stays with its entry.
          <li key={history.length - index}>
            <span>{STATUS_NAMES[status]}</span>
            <time className="muted" dateTime={changedAt}>
              {formatLocalDay(changedAt)}
            </time>
          </li>
        ))}
      </ol>
    </section>
  )
}

export default ApplicationPage
