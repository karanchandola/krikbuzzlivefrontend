import { useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { useNavigate } from 'react-router-dom'
import { ArrowUpRight, LogOut, Target, Trophy, UserRound } from 'lucide-react'
import { Button } from '../components/ui/button'
import { api, clearAccessToken, getErrorMessage } from '../lib/api'
import { logout } from '../store/authSlice'

export function ProfilePage() {
  const user = useSelector((state) => state.auth.user)
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)
  const dispatch = useDispatch()
  const navigate = useNavigate()

  async function handleLogout() {
    setPending(true)
    setError('')
    try {
      await api.post('/auth/logout')
      clearAccessToken()
      dispatch(logout())
      navigate('/', { replace: true })
    } catch (requestError) {
      setError(getErrorMessage(requestError, 'The server could not end this session.'))
    } finally {
      setPending(false)
    }
  }

  const userName = user?.userName || user?.username || user?.name || 'Cricket fan'
  const points = user?.totalPoints ?? user?.points ?? 0
  const exactHits = user?.exactHits ?? user?.stats?.exactHits ?? 0
  const accuracy = user?.predictionAccuracy ?? user?.accuracy ?? '—'

  return (
    <div className="profile-page page-shell">
      <p className="eyebrow">YOUR KRICKBUZZ CARD</p>
      <div className="profile-card">
        <div className="profile-avatar"><UserRound size={30} /></div>
        <div className="profile-identity"><span className="profile-label">MATCH DAY REGULAR</span><h1>{userName}</h1><p>{user?.email || 'Your match-day profile'}</p></div>
        <span className="profile-spark"><Trophy size={17} /></span>
      </div>
      {error && <div className="notice notice-error" role="alert">{error}</div>}
      <div className="profile-stats">
        <article className="profile-stat"><span className="profile-stat-icon"><Trophy size={17} /></span><span className="profile-label">TOTAL POINTS</span><strong>{points}</strong><small>Across your matches</small></article>
        <article className="profile-stat"><span className="profile-stat-icon accuracy-icon"><Target size={17} /></span><span className="profile-label">EXACT HITS</span><strong>{exactHits}</strong><small>{accuracy === '—' ? 'Nailed the call' : `${accuracy}% prediction accuracy`}</small></article>
      </div>
      <Button variant="outline" className="logout-button" disabled={pending} onClick={handleLogout}><LogOut size={16} /> {pending ? 'Signing out…' : 'Sign out'} <ArrowUpRight size={15} /></Button>
    </div>
  )
}
