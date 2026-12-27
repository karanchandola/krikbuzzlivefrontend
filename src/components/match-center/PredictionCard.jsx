import { useSelector } from 'react-redux'
import { Check, CircleDot, LockKeyhole, Sparkles, Target } from 'lucide-react'
import { isPredictionOpen, overNumber } from './match-data'

export function PredictionCard({ match, saving, locked, onPredict, error, onLogin }) {
  const isAuthenticated = useSelector((state) => state.auth.isAuthenticated)
  const open = isPredictionOpen(match)
  const currentOver = overNumber(match)
  const title = match.openOver?.title || match.openOver?.label || `Predict over ${currentOver} runs`
  const selected = locked?.bucket || (typeof locked?.prediction === 'string' ? locked.prediction : locked?.prediction?.bucket) || match.myPrediction?.bucket
  const buckets = [
    { id: '0-5', label: '0–5', detail: 'A steady over' },
    { id: '6-10', label: '6–10', detail: 'Keep it moving' },
    { id: '11+', label: '11+', detail: 'Let it fly' },
  ]

  return (
    <section className={`prediction-card${open ? ' prediction-open' : ' prediction-closed'}`}>
      <div className="prediction-head">
        <span className="prediction-icon"><Target size={17} /></span>
        <div><p className="prediction-eyebrow">YOUR MOMENT TO CALL IT</p><h2>{title}</h2></div>
        {open && <span className="prediction-open-tag"><i /> OPEN</span>}
      </div>
      {open ? (
        selected ? (
          <>
            <div className="prediction-locked"><span className="locked-check"><Check size={17} /></span><span><b>Call locked in: {selected} runs</b><small>Over {currentOver} · Good luck out there.</small></span><Sparkles className="locked-sparkle" size={18} /></div>
            {error && <p className="inline-error" role="status">{error}</p>}
          </>
        ) : (
          <>
            <div className="prediction-options">{buckets.map((bucket) => (
              <button key={bucket.id} className="prediction-option" disabled={saving} onClick={() => onPredict(bucket.id)} type="button">
                <strong>{bucket.label}</strong><span>{bucket.detail}</span>
              </button>
            ))}</div>
            <p className="prediction-footnote"><LockKeyhole size={12} /> One pick per over. Make it count.</p>
            {error && <p className="inline-error" role="alert">{error}</p>}
          </>
        )
      ) : (
        <div className="prediction-wait"><span className="wait-ball"><CircleDot size={17} /></span><span><b>{match.status === 'COMPLETED' ? 'That’s the over.' : `Scoring over ${currentOver - 1}…`}</b><small>Next prediction opens at the start of the next over.</small></span><span className="wait-indicator">WAITING</span></div>
      )}
      {!isAuthenticated && open && !selected && (
        <button className="prediction-login-overlay" onClick={onLogin} type="button" aria-label="Log in to make a prediction" />
      )}
    </section>
  )
}
