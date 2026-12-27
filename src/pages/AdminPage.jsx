import { useCallback, useEffect, useState } from 'react'
import { Activity, Play, RefreshCw, ShieldCheck } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Button } from '../components/ui/button'
import { api, getErrorMessage, unwrap } from '../lib/api'
import { useSelector } from 'react-redux'

function readMatches(payload) {
  if (Array.isArray(payload)) return payload
  return payload?.matches || payload?.data?.matches || []
}

function matchId(match) {
  return match?._id || match?.id
}

function matchScore(match) {
  const innings = Array.isArray(match?.innings) ? match.innings : []
  const current = innings.find((item) => Number(item.number) === Number(match.currentInnings))
    || innings.at(-1)
  if (!current) return 'Score unavailable'
  const completedOvers = Math.floor((Number(current.legalBalls) || 0) / 6)
  const ballsInOver = (Number(current.legalBalls) || 0) % 6
  return `Innings ${current.number}: ${current.runs ?? 0}/${current.wickets ?? 0} (${completedOvers}.${ballsInOver} ov)`
}

export function AdminPage() {
  const user = useSelector((state) => state.auth.user)
  const [matches, setMatches] = useState([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [simulating, setSimulating] = useState(false)
  const [error, setError] = useState('')
  const [lastBall, setLastBall] = useState(null)

  const fetchMatches = useCallback(async () => {
    return readMatches(unwrap(await api.get('/matches')))
  }, [])

  const refreshMatches = useCallback(async () => {
    setError('')
    setRefreshing(true)
    try {
      setMatches(await fetchMatches())
    } catch (requestError) {
      setError(getErrorMessage(requestError, 'Could not load match details.'))
    } finally {
      setRefreshing(false)
    }
  }, [fetchMatches])

  useEffect(() => {
    let active = true
    fetchMatches()
      .then((nextMatches) => {
        if (active) setMatches(nextMatches)
      })
      .catch((requestError) => {
        if (active) setError(getErrorMessage(requestError, 'Could not load match details.'))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [fetchMatches])

  async function simulateNextBall() {
    setError('')
    setLastBall(null)
    setSimulating(true)
    try {
      const result = unwrap(await api.post('/matches/demo/simulate'))
      setLastBall(result?.ball || null)
      await refreshMatches()
    } catch (requestError) {
      setError(getErrorMessage(requestError, 'The simulator could not add a ball.'))
    } finally {
      setSimulating(false)
    }
  }

  return (
    <div className="admin-page page-shell">
      <header className="admin-page-heading">
        <div className="admin-heading-icon"><ShieldCheck size={22} /></div>
        <div><p className="eyebrow">ADMIN TOOLS</p><h1>Match control room</h1><p>Signed in as {user?.name || user?.username || user?.email}.</p></div>
        <Button aria-label="Refresh match details" disabled={refreshing || loading} onClick={refreshMatches} size="icon" type="button" variant="outline"><RefreshCw size={16} /></Button>
      </header>

      {error && <div className="notice notice-error" role="alert">{error}</div>}

      <section className="admin-matches-card">
        <div className="admin-section-heading"><div><p className="profile-label">LIVE MATCH DATA</p><h2>Matches</h2></div><Activity size={18} /></div>
        {loading ? (
          <div className="admin-state"><span className="loading-spinner" /> Loading match details…</div>
        ) : matches.length ? (
          <div className="admin-match-list">
            {matches.map((match) => {
              const id = matchId(match)
              const isDemo = id === 'demo'
              return (
                <article className="admin-match-row" key={id}>
                  <div className="admin-match-details">
                    <span className={`status${/live|in.?progress/i.test(match.status || '') ? ' status-live' : ' status-upcoming'}`}>{match.status || 'UNKNOWN'}</span>
                    <h3>{match.title || `Match ${id}`}</h3>
                    <p>{matchScore(match)} · Last ball sequence {match.lastSeq ?? '—'}</p>
                  </div>
                  <div className="admin-match-actions">
                    <Link to={`/match/${id}`}>Open match</Link>
                    {isDemo ? (
                      <Button disabled={simulating} onClick={simulateNextBall} type="button">
                        <Play size={14} /> {simulating ? 'Simulating…' : 'Simulate one ball'}
                      </Button>
                    ) : <span className="admin-demo-only">Manual simulation is demo-only</span>}
                  </div>
                </article>
              )
            })}
          </div>
        ) : (
          <div className="admin-state">No matches are available.</div>
        )}
      </section>

      {lastBall && (
        <section className="admin-last-ball" aria-live="polite">
          <h2>Delivery added</h2>
          <p>Sequence {lastBall.seq ?? '—'} · Over {lastBall.over ?? '—'}.{lastBall.ballInOver ?? '—'} · {lastBall.commentary?.text || `${lastBall.runs?.total ?? 0} runs`}</p>
        </section>
      )}
    </div>
  )
}
