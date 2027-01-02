import { Navigate, useNavigate } from 'react-router'
import { putJson } from '../api/putJson.ts'
import PageMessage from '../components/PageMessage.tsx'
import { toLogin } from '../session/session.ts'
import { canEdit } from '../trackers/tracker.ts'
import type { Application } from './application.ts'
import ApplicationForm, { type NewApplication } from './ApplicationForm.tsx'
import BackLink from './BackLink.tsx'
import { errorMessage } from './errorMessage.ts'
import { useApplication } from './useApplication.ts'

/** The form with the saved data. Saving opens the details. */
function EditApplicationPage() {
  const { listPath, detailsPath, url, result, handleError } = useApplication()
  const navigate = useNavigate()

  function openDetails() {
    navigate(detailsPath, { replace: true })
  }

  // The status is changed only on the details page, so it is not sent.
  async function save({ status: _status, ...data }: NewApplication) {
    const answer = await putJson<Application>(url, data)
    if ('data' in answer) {
      openDetails()
    } else if ('error' in answer) {
      handleError(answer.error)
    }
    return answer
  }

  let error: string | undefined
  if (result) {
    if ('error' in result) {
      error = result.error
    } else if (!canEdit(result.tracker.role)) {
      error = 'no_permission'
    }
  }

  const login = error && toLogin(error)
  if (login) {
    return <Navigate {...login} />
  }

  return (
    <>
      <PageMessage kind="error" message={error && errorMessage(error)} />
      {!error && result && 'application' in result && (
        <>
          <h1>Edit application</h1>
          <ApplicationForm
            key={url}
            application={result.application}
            onSave={save}
            onCancel={openDetails}
          />
        </>
      )}
      {error && <BackLink listPath={listPath} error={error} />}
    </>
  )
}

export default EditApplicationPage
