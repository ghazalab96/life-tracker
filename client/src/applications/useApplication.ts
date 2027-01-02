import { useEffect, useState } from 'react'
import { useParams } from 'react-router'
import { getJson } from '../api/getJson.ts'
import { toLogin } from '../session/session.ts'
import type { Tracker } from '../trackers/tracker.ts'
import type { Application } from './application.ts'
import { mainError } from './mainError.ts'

type PageResult =
  | { tracker: Tracker; application: Application }
  | { error: string }

/**
 * Loads the tracker and the application of the address, for the details page
 * and the page to edit it.
 */
export function useApplication() {
  const { trackerId = '', applicationId = '' } = useParams()
  const [loaded, setLoaded] = useState<{ url: string; result: PageResult }>()

  const listPath = `/trackers/${encodeURIComponent(trackerId)}`
  const detailsPath = `${listPath}/applications/${encodeURIComponent(applicationId)}`
  const trackerUrl = `/api${listPath}`
  const url = `/api${detailsPath}`

  useEffect(() => {
    let outdated = false

    async function load() {
      const result = await loadPage(trackerUrl, url)
      if (!outdated) {
        setLoaded({ url, result })
      }
    }
    void load()

    return () => {
      outdated = true
    }
  }, [trackerUrl, url])

  // An answer can arrive when the address already belongs to another
  // application. It must not replace what is shown then.
  function update(change: (result: PageResult) => PageResult) {
    setLoaded((current) =>
      current?.url === url ? { url, result: change(current.result) } : current,
    )
  }

  return {
    listPath,
    detailsPath,
    /** The address of the application on the server. */
    url,
    /** `undefined` until the answers for this address are there. */
    result: loaded?.url === url ? loaded.result : undefined,
    /** Shows the application as the server sent it after a change. */
    showApplication(application: Application) {
      update((result) =>
        'error' in result ? result : { ...result, application },
      )
    },
    /**
     * Call this with the error of every refused change. If the application is
     * gone or the login has ended, `result` becomes this error. All other
     * errors are shown next to the button, so that no entered data is lost.
     */
    handleError(error: string) {
      if (error === 'not_found' || toLogin(error)) {
        update(() => ({ error }))
      }
    },
  }
}

async function loadPage(trackerUrl: string, url: string): Promise<PageResult> {
  const [tracker, application] = await Promise.all([
    getJson<Tracker>(trackerUrl),
    getJson<Application>(url),
  ])

  if ('data' in tracker && 'data' in application) {
    return { tracker: tracker.data, application: application.data }
  }
  return { error: mainError([tracker, application]) }
}
