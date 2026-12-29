import { Link } from 'react-router'

function NotFoundPage() {
  return (
    <>
      <h1>Page not found</h1>
      <p>
        <Link to="/login">Go to the login page</Link>
      </p>
    </>
  )
}

export default NotFoundPage
