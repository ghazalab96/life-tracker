import { useEffect, useState } from 'react'
import { Navigate, Outlet, useLocation } from 'react-router'
import { getJson } from '../api/getJson.ts'
import type { RequestResult } from '../api/request.ts'
import PageMessage from '../components/PageMessage.tsx'
import { homePath, toLogin, type Role, type SessionInfo } from './session.ts'

const FAILED = 'Something went wrong. Please try again later.'

type RequireSessionProps = {
  /** Who may see the pages inside; the other role is led to its own page. */
  role: Role
}

/**
 * Route wrapper for inner pages. The pages inside get the logged-in person
 * with `useOutletContext<SessionInfo>()`.
 */
function RequireSession({ role }: RequireSessionProps) {
  // Every navigation has its own key, also one to the same address.
  const { key } = useLocation()
  const [result, setResult] = useState<RequestResult<SessionInfo>>()

  useEffect(() => {
    let outdated = false

    async function findSession() {
      const answer = await getJson<SessionInfo>('/api/auth/session')
      if (!outdated) {
        setResult(answer)
      }
    }
    void findSession()

    return () => {
      outdated = true
    }
  }, [key])

  if (result && 'data' in result) {
    return result.data.role === role ? (
      <Outlet context={result.data} />
    ) : (
      <Navigate to={homePath(result.data.role)} replace />
    )
  }

  const login = result && 'error' in result && toLogin(result.error)
  if (login) {
    return <Navigate {...login} />
  }

  // Empty until the first answer, so a Visitor never sees an inner page.
  return <PageMessage kind="error" message={result && FAILED} />
}

export default RequireSession
