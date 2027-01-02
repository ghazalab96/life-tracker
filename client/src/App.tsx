import { Navigate, Route, Routes } from 'react-router'
import ApplicationListPage from './applications/ApplicationListPage.tsx'
import ApplicationPage from './applications/ApplicationPage.tsx'
import EditApplicationPage from './applications/EditApplicationPage.tsx'
import NewApplicationPage from './applications/NewApplicationPage.tsx'
import AdminPage from './pages/AdminPage.tsx'
import ForgotPasswordPage from './pages/ForgotPasswordPage.tsx'
import HomePage from './pages/HomePage.tsx'
import LoginPage from './pages/LoginPage.tsx'
import NotFoundPage from './pages/NotFoundPage.tsx'
import RegisterDonePage from './pages/RegisterDonePage.tsx'
import RegisterPage from './pages/RegisterPage.tsx'
import ResendVerificationPage from './pages/ResendVerificationPage.tsx'
import ResetPasswordPage from './pages/ResetPasswordPage.tsx'
import VerifyEmailPage from './pages/VerifyEmailPage.tsx'
import RequireSession from './session/RequireSession.tsx'

function App() {
  return (
    <main className="page">
      <div className="card">
        <div className="brand">
          <img src="/favicon.svg" alt="" />
          life tracker
        </div>
        <div className="card-content">
          <Routes>
            <Route path="/" element={<Navigate to="/login" replace />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/register/done" element={<RegisterDonePage />} />
            <Route path="/verify-email" element={<VerifyEmailPage />} />
            <Route path="/verify-email/resend" element={<ResendVerificationPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
            <Route path="/reset-password" element={<ResetPasswordPage />} />
            <Route element={<RequireSession role="USER" />}>
              <Route path="/home" element={<HomePage />} />
              <Route
                path="/trackers/:trackerId"
                element={<ApplicationListPage />}
              />
              <Route
                path="/trackers/:trackerId/applications/new"
                element={<NewApplicationPage />}
              />
              <Route
                path="/trackers/:trackerId/applications/:applicationId"
                element={<ApplicationPage />}
              />
              <Route
                path="/trackers/:trackerId/applications/:applicationId/edit"
                element={<EditApplicationPage />}
              />
            </Route>
            <Route element={<RequireSession role="ADMINISTRATOR" />}>
              <Route path="/admin" element={<AdminPage />} />
            </Route>
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </div>
      </div>
    </main>
  )
}

export default App
