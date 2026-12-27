import { useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { Link, useNavigate } from 'react-router-dom'
import { LogOut, UserRound } from 'lucide-react'
import { api, clearAccessToken, getErrorMessage } from '../lib/api'
import { isAdmin } from '../lib/permissions'
import { logout } from '../store/authSlice'

export function Navbar() {
  const { isAuthenticated, user } = useSelector((state) => state.auth)
  const dispatch = useDispatch()
  const navigate = useNavigate()
  const [logoutError, setLogoutError] = useState('')
  const name = user?.userName || user?.username || user?.name || 'Fan'
  const points = user?.liveMatchPoints ?? user?.totalPoints ?? user?.points

  async function signOut() {
    try {
      await api.post('/auth/logout')
      clearAccessToken()
      dispatch(logout())
      navigate('/', { replace: true })
    } catch (error) {
      setLogoutError(getErrorMessage(error, 'Could not sign out. Please try again.'))
    }
  }

  return (
    <header className="topbar">
      <div className="topbar-inner">
        <Link className="brand" to="/" aria-label="KrikBuzzLive home">
          <span className="brand-mark">K</span>
          <span className="brand-word">krikbuzz<span>live</span></span>
          <i className="brand-live-dot" />
        </Link>
        <nav className="topbar-center" aria-label="Main navigation"><Link to="/">Matches</Link></nav>
        <div className="topbar-actions">
          {isAuthenticated ? (
            <>
              {points != null && <span className="points-chip"><span>⚡</span> {points} <small>pts</small></span>}
              <details className="user-menu">
                <summary><span className="user-avatar">{String(name).slice(0, 1).toUpperCase()}</span><span className="user-menu-name">{name}</span></summary>
                <div className="user-menu-popover">
                  <Link to="/profile"><UserRound size={15} /> Your profile</Link>
                  {isAdmin(user) && <Link to="/admin">Admin dashboard</Link>}
                  <button type="button" onClick={signOut}><LogOut size={15} /> Sign out</button>
                </div>
              </details>
            </>
          ) : (
            <>
              <Link className="topbar-login" to="/login">Log in</Link>
              <Link className="topbar-signup" to="/signup">Sign up</Link>
            </>
          )}
        </div>
        {logoutError && <span className="navbar-error" role="alert">{logoutError}</span>}
      </div>
    </header>
  )
}