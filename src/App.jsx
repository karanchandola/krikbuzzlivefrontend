import { useEffect } from 'react'
import { Provider, useDispatch, useSelector } from 'react-redux'
import { BrowserRouter, Link, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { Navbar } from './components/Navbar'
import { Auth } from './pages/AuthPage'
import { MatchCenter } from './pages/MatchCenter'
import { MatchLobby } from './pages/MatchLobby'
import { ProfilePage } from './pages/ProfilePage'
import { AdminPage } from './pages/AdminPage'
import { login, logout } from './store/authSlice'
import store from './store/store'
import './App.css'
import { authSessionExpiredEvent, clearAccessToken } from './lib/api'
import { fetchCurrentUser } from './lib/auth'
import { isAdmin } from './lib/permissions'

function ProtectedRoute({ children }) {
  const { isAuthenticated, authChecked } = useSelector((state) => state.auth)
  const location = useLocation()

  if (!authChecked) return <div className="route-loading" aria-label="Checking your session" />
  if (!isAuthenticated) return <Navigate to="/login" replace state={{ from: location.pathname }} />
  return children
}

function AdminRoute({ children }) {
  const user = useSelector((state) => state.auth.user)

  if (isAdmin(user)) return children

  return (
    <section className="admin-access-denied page-shell" role="alert">
      <h1>Admin access required</h1>
      <p>Your account does not have permission to open the admin dashboard.</p>
      <Link to="/">Back to matches</Link>
    </section>
  )
}

function PublicOnlyRoute({ children }) {
  const { isAuthenticated, authChecked } = useSelector((state) => state.auth)
  const location = useLocation()
  const destination = location.state?.from || '/'

  if (!authChecked) return <div className="route-loading" aria-label="Checking your session" />
  if (isAuthenticated) return <Navigate to={destination} replace />
  return children
}

function AppRoutes() {
  const dispatch = useDispatch()
  const themeMode = useSelector((state) => state.theme.mode)

  useEffect(() => {
    document.documentElement.classList.toggle('dark', themeMode === 'dark')
    document.documentElement.dataset.theme = themeMode
    localStorage.setItem('theme', themeMode)
  }, [themeMode])

  useEffect(() => {
    const handleSessionExpired = () => {
      clearAccessToken()
      dispatch(logout())
    }
    window.addEventListener(authSessionExpiredEvent, handleSessionExpired)
    return () => window.removeEventListener(authSessionExpiredEvent, handleSessionExpired)
  }, [dispatch])

  useEffect(() => {
    let active = true
    fetchCurrentUser()
      .then((user) => {
        if (active) dispatch(user ? login(user) : logout())
      })
      .catch((error) => {
        console.error('Could not verify the current user session:', error)
        if (active) dispatch(logout())
      })
    return () => { active = false }
  }, [dispatch])

  return (
    <>
      <Navbar />
      <main className="app-main">
        <Routes>
          <Route path="/" element={<MatchLobby />} />
          <Route path="/match/:matchId" element={<MatchCenter />} />
          <Route path="/login" element={<PublicOnlyRoute><Auth mode="login" /></PublicOnlyRoute>} />
          <Route path="/signup" element={<PublicOnlyRoute><Auth mode="signup" /></PublicOnlyRoute>} />
          <Route path="/profile" element={<ProtectedRoute><ProfilePage /></ProtectedRoute>} />
          <Route path="/admin" element={<ProtectedRoute><AdminRoute><AdminPage /></AdminRoute></ProtectedRoute>} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
    </>
  )
}

export default function App() {
  return (
    <Provider store={store}>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </Provider>
  )
}
