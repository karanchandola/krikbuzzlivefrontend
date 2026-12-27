import { Bell, BellOff } from 'lucide-react'
import {
  ballLabel,
  ballTone,
  displayScore,
  formatOvers,
  getCurrentInnings,
  getTeam,
  getTeamInnings,
  playerName,
  recentBalls,
} from './match-data'

export function Scoreboard({ match, balls, pulseKey, wicketAlertsEnabled, onToggleWicketAlerts }) {
  const first = getTeam(match, 0)
  const second = getTeam(match, 1)
  const firstInnings = getTeamInnings(match, first)
  const secondInnings = getTeamInnings(match, second)
  const innings = getCurrentInnings(match)
  const latestSix = recentBalls(balls)
  const latestBall = latestSix.at(-1)
  const runs = Number(innings?.runs)
  const legalBalls = Number(innings?.legalBalls)
  const currentRunRate = match.currentRunRate
    ?? (legalBalls > 0 && Number.isFinite(runs) ? (runs * 6 / legalBalls).toFixed(2) : null)
  const currentOver = formatOvers(innings?.legalBalls) ?? match.currentOver ?? match.openOver?.over ?? '—'
  const striker = playerName(match.striker)
    || playerName(match.currentStriker)
    || playerName(latestBall?.striker)
    || playerName(latestBall?.batter)
    || playerName(match.batter)
    || playerName(match.currentBatter)
  const nonStriker = playerName(match.nonStriker)
    || playerName(match.currentNonStriker)
    || playerName(latestBall?.nonStriker)

  return (
    <section className="scoreboard-card">
      <div className="scoreboard-meta">
        <span className="score-match-label">{match.title || match.series || match.tournament || match.venue || 'MATCH CENTER'}</span>
        <div className="score-meta-actions">
          <span className="score-live"><i /> {match.status || 'LIVE'} <span className="score-divider">·</span> {match.format || match.overs || 'T20'}</span>
          <button
            aria-label={wicketAlertsEnabled ? 'Turn off wicket alerts' : 'Enable wicket alerts'}
            aria-pressed={wicketAlertsEnabled}
            className={`wicket-alert-toggle${wicketAlertsEnabled ? ' is-enabled' : ''}`}
            onClick={onToggleWicketAlerts}
            title={wicketAlertsEnabled ? 'Wicket alerts enabled on this device' : 'Enable wicket alerts on this device'}
            type="button"
          >
            {wicketAlertsEnabled ? <Bell size={12} /> : <BellOff size={12} />}
          </button>
        </div>
      </div>
      <div className="score-teams">
        <div className="score-team">
          <span className="score-team-mark">{String(first.shortName || first.name || 'A').slice(0, 3).toUpperCase()}</span>
          <div className="score-team-data"><span className="score-team-name">{first.shortName || first.name || 'Team one'}</span><strong className={pulseKey ? 'score-number score-pulse' : 'score-number'} key={`${pulseKey}-first`}>{displayScore(first, firstInnings)}</strong></div>
        </div>
        <span className="score-vs">v</span>
        <div className="score-team score-team-right">
          <div className="score-team-data"><span className="score-team-name">{second.shortName || second.name || 'Team two'}</span><strong className="score-number">{displayScore(second, secondInnings)}</strong></div>
          <span className="score-team-mark mark-alt">{String(second.shortName || second.name || 'B').slice(0, 3).toUpperCase()}</span>
        </div>
      </div>
      <div className="scoreboard-bottom">
        <span className="run-rate">{currentRunRate != null ? <>CRR <b>{currentRunRate}</b></> : match.summary || 'The next ball could change everything.'}</span>
        {match.requiredRunRate != null && <span className="run-rate">RRR <b>{match.requiredRunRate}</b></span>}
        <div className="recent-balls"><span>LAST 6</span>{latestSix.length ? latestSix.map((ball, index) => {
          const value = ballLabel(ball)
          return <i key={ball._id || ball.id || `${ball.over}-${ball.ball}-${index}`} className={ballTone(value)}>{value}</i>
        }) : <span className="recent-empty">Ball updates arrive here</span>}</div>
      </div>
      <div className="player-strip">
        <span><b>OVER</b> {currentOver}</span>
        <span><b>STRIKER</b> {striker || '—'}</span>
        <span><b>NON-STRIKER</b> {nonStriker || '—'}</span>
        <span><b>BOWLER</b> {playerName(match.bowler) || playerName(latestBall?.bowler) || playerName(match.currentBowler) || '—'}</span>
      </div>
    </section>
  )
}
