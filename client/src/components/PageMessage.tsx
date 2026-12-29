type PageMessageProps = {
  /** The text to show and announce; leave it out while there is none. */
  message?: string
  kind?: 'info' | 'error'
}

/**
 * A message about the whole page. Render it from the start, also without a
 * message: screen readers only announce changes inside an existing live region.
 */
function PageMessage({ message, kind = 'info' }: PageMessageProps) {
  return (
    <div className="page-message" aria-live="polite">
      {message && <p className={`page-message-${kind}`}>{message}</p>}
    </div>
  )
}

export default PageMessage
