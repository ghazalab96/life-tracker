import { Link } from 'react-router'

type BackLinkProps = {
  /** The address of the list of this tracker. */
  listPath: string
  /** The error that the page shows, if any. */
  error?: string
}

/** The way back to the list, or to the home page if there may be no list. */
function BackLink({ listPath, error }: BackLinkProps) {
  return (
    <p>
      {error === 'not_found' ? (
        <Link to="/home">Back to home</Link>
      ) : (
        <Link to={listPath}>Back to the list</Link>
      )}
    </p>
  )
}

export default BackLink
