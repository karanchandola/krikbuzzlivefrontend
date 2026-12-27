import { useEffect, useRef, useState } from 'react'
import { Crown, LockKeyhole, MessageCircle, Radio, Send, Sparkles, Target, Trophy } from 'lucide-react'
import { Button } from '../ui/button'
import { ballLabel, ballPosition, ballTone, chatAuthorName, commentaryText, sortCommentaryNewestFirst } from './match-data'

export function TabButton({ active, children, onClick, icon: Icon }) {
  return <button className={`workspace-tab${active ? ' is-active' : ''}`} onClick={onClick} type="button">{Icon && <Icon size={15} />}<span>{children}</span></button>
}

export function WorkspaceHeading({ title, children }) {
  return <div className="panel-heading"><div><p className="prediction-eyebrow">IN THE MOMENT</p><h2>{title}</h2></div>{children}</div>
}

export function CommentaryPanel({ balls, loading, error }) {
  return (
    <div className="panel-content commentary-list">
      {loading && !balls.length && <div className="panel-loading"><span className="loading-spinner" /> Loading ball-by-ball…</div>}
      {error && <div className="panel-inline-error" role="alert">{error}</div>}
      {!loading && !balls.length && !error && <div className="panel-empty"><Radio size={20} /><b>Waiting for the first ball</b><span>Commentary will appear as the match unfolds.</span></div>}
      {sortCommentaryNewestFirst(balls).map((ball, index) => {
        const label = ballLabel(ball)
        const commentary = commentaryText(ball)
        const position = ballPosition(ball)
        return (
          <article className="commentary-item" key={ball._id || ball.id || `${ball.over}-${ball.ball}-${index}`}>
            <span className={`commentary-badge ${ballTone(label)}`}>{label}</span>
            <div className="commentary-copy"><div className="commentary-meta"><b>{position || 'LIVE UPDATE'}</b><span>{ball.time || ball.createdAt ? new Date(ball.time || ball.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Just now'}</span></div><p>{commentary}</p></div>
          </article>
        )
      })}
    </div>
  )
}

function messageText(item) {
  const value = item.message || item.text || item.content
  if (typeof value === 'string' || typeof value === 'number') return String(value)
  if (value && typeof value === 'object') {
    const text = value.text || value.message
    if (typeof text === 'string' || typeof text === 'number') return String(text)
  }
  return ''
}

export function ChatPanel({ messages, onSend, sending, error, authenticated, onLogin, currentUserId }) {
  const [message, setMessage] = useState('')
  const listRef = useRef(null)
  const recentMessages = messages.slice(-150)
  useEffect(() => {
    if (listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight
  }, [messages.length])

  async function submit(event) {
    event.preventDefault()
    if (!message.trim()) return
    await onSend(message.trim())
    setMessage('')
  }

  return (
    <div className="chat-panel">
      <div className="chat-room-meta"><span><i /> Match room</span><span>{recentMessages.length} recent {recentMessages.length === 1 ? 'message' : 'messages'}</span></div>
      <div className="chat-messages" ref={listRef}>
        {recentMessages.length ? recentMessages.map((item, index) => {
          const authorName = chatAuthorName(item, currentUserId)
          return (
            <article className="chat-message" key={item._id || item.id || `${item.createdAt}-${index}`}>
              <span className="chat-avatar">{authorName.slice(0, 1).toUpperCase()}</span>
              <div><div className="chat-message-meta"><b>{authorName}</b><time>{item.createdAt ? new Date(item.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''}</time></div><p>{messageText(item)}</p></div>
            </article>
          )
        }) : <div className="panel-empty chat-empty"><MessageCircle size={20} /><b>The room is warming up</b><span>Be the first to share the moment.</span></div>}
      </div>
      {error && <p className="inline-error chat-error" role="alert">{error}</p>}
      {authenticated ? (
        <form className="chat-compose" onSubmit={submit}><input aria-label="Write a chat message" value={message} onChange={(event) => setMessage(event.target.value)} placeholder="Say something about the game…" maxLength={500} /><Button size="icon" aria-label="Send message" disabled={sending || !message.trim()} type="submit"><Send size={15} /></Button></form>
      ) : (
        <button className="chat-login-prompt" onClick={onLogin} type="button"><LockKeyhole size={14} /> Sign in to join the conversation <span>→</span></button>
      )}
    </div>
  )
}

export function LeaderboardPanel({ entries, loading, error }) {
  return (
    <div className="panel-content leaderboard-list">
      <div className="leaderboard-caption"><span>RANK & FAN</span><span>POINTS</span></div>
      {loading && !entries.length && <div className="panel-loading"><span className="loading-spinner" /> Loading the board…</div>}
      {error && <div className="panel-inline-error" role="alert">{error}</div>}
      {!loading && !entries.length && !error && <div className="panel-empty"><Trophy size={20} /><b>The leaderboard starts here</b><span>Points appear as fans make their calls.</span></div>}
      {entries.slice(0, 20).map((entry, index) => (
        <div className={`leader-row${index === 0 ? ' leader-first' : ''}`} key={entry.userId || entry._id || entry.id || entry.userName || index}>
          <span className="leader-rank">{index === 0 ? <Crown size={15} /> : String(entry.rank || index + 1).padStart(2, '0')}</span>
          <span className="leader-avatar">{String(entry.userName || entry.username || entry.user?.userName || '?').slice(0, 1).toUpperCase()}</span>
          <span className="leader-name">{entry.userName || entry.username || entry.user?.userName || 'Fan'}<small>{entry.exactHits ?? 0} exact hits</small></span>
          <strong className="leader-points">{entry.totalPoints ?? entry.points ?? 0}<small>pts</small></strong>
        </div>
      ))}
    </div>
  )
}

export function PicksPanel({ picks, loading, error }) {
  return (
    <div className="panel-content picks-list">
      {loading && !picks.length && <div className="panel-loading"><span className="loading-spinner" /> Fetching your calls…</div>}
      {error && <div className="panel-inline-error" role="alert">{error}</div>}
      {!loading && !picks.length && !error && <div className="panel-empty"><Target size={20} /><b>Your calls live here</b><span>Make an over prediction and follow how it lands.</span></div>}
      {picks.map((pick, index) => (
        <article className="pick-row" key={pick._id || pick.id || `${pick.overNumber}-${index}`}>
          <span className={`pick-result${pick.points > 0 ? ' pick-won' : ''}`}>{pick.points > 0 ? <Sparkles size={15} /> : <Target size={15} />}</span>
          <div className="pick-details"><b>Over {pick.overNumber ?? pick.over ?? index + 1}: {pick.bucket || pick.prediction}</b><span>{pick.actualRuns != null || pick.actual != null ? `Actual: ${pick.actualRuns ?? pick.actual} runs` : 'Waiting for over result'}</span></div>
          <strong className={pick.points > 0 ? 'points-won' : ''}>{pick.points > 0 ? '+' : ''}{pick.points ?? 0}<small>pts</small></strong>
        </article>
      ))}
    </div>
  )
}
