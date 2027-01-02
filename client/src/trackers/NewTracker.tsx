import { useEffect, useRef, useState, type SubmitEvent } from 'react'
import { useNavigate } from 'react-router'
import { postJson } from '../api/postJson.ts'
import PageMessage from '../components/PageMessage.tsx'
import TextField from '../components/TextField.tsx'
import { toLogin } from '../session/session.ts'
import type { Tracker } from './tracker.ts'
import './trackers.css'

const NO_PERMISSION = 'You can only look at this tracker.'
const FAILED = 'Something went wrong. Please try again later.'

type NewTrackerProps = {
  /** Gets the tracker that the server created. */
  onCreated: (tracker: Tracker) => void
}

/** The button "New tracker". Selecting it shows the form in its place. */
function NewTracker({ onCreated }: NewTrackerProps) {
  const buttonRef = useRef<HTMLButtonElement>(null)
  const wasOpen = useRef(false)
  const [open, setOpen] = useState(false)

  // The form is gone after closing, so the focus goes back to the button.
  useEffect(() => {
    if (wasOpen.current && !open) {
      buttonRef.current?.focus()
    }
    wasOpen.current = open
  }, [open])

  if (!open) {
    return (
      <button ref={buttonRef} type="button" onClick={() => setOpen(true)}>
        New tracker
      </button>
    )
  }

  return (
    <NewTrackerForm
      onCreated={(tracker) => {
        setOpen(false)
        onCreated(tracker)
      }}
      onCancel={() => setOpen(false)}
    />
  )
}

type NewTrackerFormProps = NewTrackerProps & { onCancel: () => void }

function NewTrackerForm({ onCreated, onCancel }: NewTrackerFormProps) {
  const navigate = useNavigate()
  const inputRef = useRef<HTMLInputElement>(null)
  const [name, setName] = useState('')
  const [errors, setErrors] = useState<string[]>([])
  const [message, setMessage] = useState<string>()
  const [busy, setBusy] = useState(false)

  // Runs when the form opens and after every refused submit, because each one
  // sets a new `errors` array.
  useEffect(() => {
    inputRef.current?.focus()
  }, [errors])

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    setMessage(undefined)

    if (name.trim() === '') {
      setErrors(['This field is required.'])
      return
    }
    setErrors([])

    setBusy(true)
    const result = await postJson<Tracker>('/api/trackers', {
      type: 'APPLICATION',
      name,
    })
    setBusy(false)

    if ('data' in result) {
      onCreated(result.data)
      return
    }
    if ('errors' in result) {
      if (result.errors.name) {
        setErrors(result.errors.name)
      } else {
        setMessage(FAILED)
      }
      return
    }

    const login = toLogin(result.error)
    if (login) {
      navigate(login.to, login)
    } else {
      setMessage(result.error === 'no_permission' ? NO_PERMISSION : FAILED)
    }
  }

  return (
    // noValidate: our own messages instead of the browser's.
    <form
      className="new-tracker"
      aria-label="New tracker"
      onSubmit={handleSubmit}
      noValidate
    >
      <TextField
        ref={inputRef}
        label="Name"
        name="name"
        autoComplete="off"
        required
        value={name}
        onChange={(event) => setName(event.target.value)}
        errors={errors}
      />
      <PageMessage kind="error" message={message} />
      <div className="new-tracker-buttons">
        <button type="submit" disabled={busy}>
          Save
        </button>
        <button
          type="button"
          className="new-tracker-cancel"
          disabled={busy}
          onClick={onCancel}
        >
          Cancel
        </button>
      </div>
    </form>
  )
}

export default NewTracker
