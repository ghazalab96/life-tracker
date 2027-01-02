import { useEffect, useId, useRef, useState } from 'react'
import { REQUEST_FAILED, type RequestResult } from '../api/request.ts'
import PageMessage from '../components/PageMessage.tsx'
import { errorMessage } from './errorMessage.ts'
import './applications.css'

type DeleteApplicationProps = {
  /**
   * Deletes the application. This component shows the error of the result;
   * what happens after a success is up to the page.
   */
  onDelete: () => Promise<RequestResult<unknown>>
}

/** The button "Delete application". Selecting it shows the question instead. */
function DeleteApplication({ onDelete }: DeleteApplicationProps) {
  const questionId = useId()
  const buttonRef = useRef<HTMLButtonElement>(null)
  const questionRef = useRef<HTMLDivElement>(null)
  const wasOpen = useRef(false)
  const [open, setOpen] = useState(false)
  const [message, setMessage] = useState<string>()
  const [busy, setBusy] = useState(false)

  // What had the focus is gone after opening and after closing.
  useEffect(() => {
    if (open) {
      questionRef.current?.focus()
    } else if (wasOpen.current) {
      buttonRef.current?.focus()
    }
    wasOpen.current = open
  }, [open])

  async function handleDelete() {
    setMessage(undefined)
    setBusy(true)
    const result = await onDelete()

    // After a success the buttons stay disabled until the list is open.
    if (!('data' in result)) {
      setBusy(false)
      setMessage(errorMessage('error' in result ? result.error : REQUEST_FAILED))
    }
  }

  if (!open) {
    return (
      <button
        ref={buttonRef}
        type="button"
        className="button-secondary"
        onClick={() => {
          setMessage(undefined)
          setOpen(true)
        }}
      >
        Delete application
      </button>
    )
  }

  return (
    // The focus is on the question and not on a button, so that a screen reader
    // reads it and nobody deletes something by pressing Enter twice.
    <div
      ref={questionRef}
      className="delete-question"
      role="group"
      aria-labelledby={questionId}
      tabIndex={-1}
    >
      <p id={questionId}>
        Delete this application for good? You cannot bring it back.
      </p>
      <PageMessage kind="error" message={message} />
      <div className="form-buttons">
        <button type="button" disabled={busy} onClick={handleDelete}>
          Delete
        </button>
        <button
          type="button"
          className="button-secondary"
          disabled={busy}
          onClick={() => setOpen(false)}
        >
          Cancel
        </button>
      </div>
    </div>
  )
}

export default DeleteApplication
