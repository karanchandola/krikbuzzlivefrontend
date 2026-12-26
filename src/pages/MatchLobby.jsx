import { useEffect, useState } from 'react'
import { ArrowRight, CalendarDays, ChevronRight, CircleDot, MapPin, Radio, Trophy } from 'lucide-react'
import { Link } from 'react-router-dom'
import { api, getErrorMessage, unwrap } from '../lib/api'

function readMatches(payload) {
  if (Array.isArray(payload)) return payload
  return payload?.matches || payload?.data?.matches || []
}

function teamName(match, index) {
  const team = match?.teams?.[index] || (index === 0 ? match?.homeTeam : match?.awayTeam)
  return typeof team === 'string' ? team : team?.shortName || team?.name || (index === 0 ? 'Home' : 'Away')
}

function teamScore(match, index) {
  const team = match?.teams?.[index] || (index === 0 ? match?.homeTeam : match?.awayTeam)
  return typeof team === 'object' ? team?.score || team?.scoreText : null
}

function MatchCard({ match }) {
  const id = match._id || match.id
  const live = /live|in.?progress/i.test(match.status || '')
  return (
    
    <Link className="fixture-card" to={`/match/${id}`}>
      <div className="fixture-card-top">
        <span className={live ? 'status status-live' : 'status status-upcoming'}>
          {live ? <><CircleDot size={11} /> LIVE NOW</> : <><CalendarDays size={12} /> {match.status || 'UPCOMING'}</>}
        </span>
        <span className="fixture-series">{match.series || match.tournament || 'CRICKET'}</span>
      </div>
      <div className="fixture-teams">
        <div className="fixture-team">
          <span className="team-monogram">{teamName(match, 0).slice(0, 3).toUpperCase()}</span>
          <span>{teamName(match, 0)}</span>
          <strong>{teamScore(match, 0) || ''}</strong>
        </div>
        <div className="fixture-vs">VS</div>
        <div className="fixture-team">
          <span className="team-monogram team-monogram-alt">{teamName(match, 1).slice(0, 3).toUpperCase()}</span>
          <span>{teamName(match, 1)}</span>
          <strong>{teamScore(match, 1) || ''}</strong>
        </div>
      </div>
      <div className="fixture-card-bottom">
        <span><MapPin size={13} /> {match.venue || match.ground || 'Match details'}</span>
        <span className="fixture-open">{live ? 'Join match' : 'Match center'} <ChevronRight size={15} /></span>
      </div>
    </Link>
  )
}

export function MatchLobby() {
  const [matches, setMatches] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    api.get('/matches')
      .then((response) => {
        if (active) setMatches(readMatches(unwrap(response)))
      })
      .catch((requestError) => {
        if (active) setError(getErrorMessage(requestError, 'Could not load matches.'))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [])

  const liveMatches = matches.filter((match) => /live|in.?progress/i.test(match.status || ''))
  const featured = liveMatches[0] || matches[0]
  const others = matches.filter((match) => match !== featured)

  return (
    <div className="lobby-page page-shell">
      <section className="lobby-intro">
        <div>
          <p className="eyebrow"><span className="eyebrow-mark" /> THE GAME, TOGETHER</p>
          <h1>Every ball has<br /><span>a little more</span> meaning.</h1>
          <p className="intro-copy">Follow the live action, back your instincts, and find your people in every over.</p>
        </div>
        <div className="intro-stats" aria-label="KrikBuzzLive highlights">
          <div className="intro-stat-icon"><Trophy size={20} /></div>
          <div><strong>One game.</strong><span>A thousand moments.</span></div>
        </div>
      </section>

      {error && <div className="notice notice-error" role="alert">{error}</div>}

      {loading ? (
        <div className="loading-card"><span className="loading-spinner" /> Finding the action…</div>
      ) : featured ? (
        <section className="featured-match">
          <div className="featured-glow" />
          <div className="featured-top">
            <span className="featured-kicker"><Radio size={14} /> {liveMatches.length ? 'HAPPENING RIGHT NOW' : 'UP NEXT'}</span>
            <span className="featured-tag">{featured.series || featured.tournament || 'MATCH CENTER'}</span>
          </div>
          <div className="featured-match-content">
            <div className="featured-team-block">
              <span className="featured-monogram">{teamName(featured, 0).slice(0, 3).toUpperCase()}</span>
              <span className="featured-team-name">{teamName(featured, 0)}</span>
              {teamScore(featured, 0) && <strong className="featured-score">{teamScore(featured, 0)}</strong>}
            </div>
            <div className="featured-middle">
              <span className={liveMatches.length ? 'live-pill' : 'upcoming-pill'}>{liveMatches.length ? <><i /> LIVE</> : 'FEATURED'}</span>
              <span className="featured-vs">v</span>
              <span className="featured-overs">{featured.overs || featured.format || 'T20'}</span>
            </div>
            <div className="featured-team-block featured-team-away">
              <span className="featured-monogram alt-monogram">{teamName(featured, 1).slice(0, 3).toUpperCase()}</span>
              <span className="featured-team-name">{teamName(featured, 1)}</span>
              {teamScore(featured, 1) && <strong className="featured-score">{teamScore(featured, 1)}</strong>}
            </div>
          </div>
          <div className="featured-footer">
            <span><MapPin size={14} /> {featured.venue || featured.ground || 'Match details inside'}</span>
            <Link className="featured-cta" to={`/match/${featured._id || featured.id}`}>
              {liveMatches.length ? 'Join live' : 'Open match'} <ArrowRight size={16} />
            </Link>
          </div>
        </section>
      ) : !error ? (
        <section className="empty-state">
          <span className="empty-icon"><Trophy size={22} /></span>
          <h2>No matches on the board yet</h2>
          <p>When your backend publishes a fixture, it will show up here.</p>
        </section>
      ) : null}

      <section className="fixtures-section">
        <div className="section-heading">
          <div><p className="eyebrow">YOUR FRONT ROW SEAT</p><h2>{liveMatches.length ? 'The rest of the action' : 'All matches'}</h2></div>
          <span className="match-count">{others.length || (featured ? 1 : 0)} MATCHES</span>
        </div>
        {others.length ? (
          <div className="fixture-grid">{others.map((match) => <MatchCard key={match._id || match.id} match={match} />)}</div>
        ) : featured ? (
          <div className="lobby-footer-note">Stay close. The next big moment is only one over away.</div>
        ) : null}
      </section>
      <footer className="page-footer"><span>KrikBuzzLive</span><span>Made for the love of the game.</span></footer>
    </div>
  )
}
