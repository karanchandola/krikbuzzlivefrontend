import { useState } from 'react'
import { Bot, Send, Sparkles } from 'lucide-react'
import { Button } from '../ui/button'

export function MatchInsights({ summaries = [], onAsk, asking, answer, error }) {
  const [question, setQuestion] = useState('')
  const latestSummaries = [...summaries]
    .sort((left, right) => (right.cycle - left.cycle) || (right.innings - left.innings))
    .slice(0, 2)

  async function submit(event) {
    event.preventDefault()
    const value = question.trim()
    if (!value || asking) return
    await onAsk(value)
    setQuestion('')
  }

  return (
    <section className="match-insights" aria-label="AI match insights">
      <div className="insights-summary">
        <div className="insights-heading"><span><Sparkles size={16} /></span><div><p>AI MATCH DESK</p><h2>Innings insights</h2></div></div>
        {latestSummaries.length ? latestSummaries.map((item) => (
          <article className="innings-summary" key={`${item.cycle}-${item.innings}`}>
            <h3>Innings {item.innings} <small>Cycle {item.cycle}</small></h3>
            <p>{item.summary?.text}</p>
            <ul>{item.summary?.highlights?.map((highlight, index) => <li key={`${item.cycle}-${item.innings}-${index}`}>{highlight}</li>)}</ul>
          </article>
        )) : <p className="insights-empty">The AI summary and three highlights will appear when an innings ends.</p>}
      </div>
      <div className="insights-ask">
        <div className="insights-heading"><span><Bot size={16} /></span><div><p>ASK THE MATCH</p><h2>Answers from match data</h2></div></div>
        <p className="ask-description">Ask about this match. If the stored data can’t answer, we’ll say so.</p>
        <form className="ask-form" onSubmit={submit}>
          <input
            aria-label="Ask the match"
            maxLength={1000}
            onChange={(event) => setQuestion(event.target.value)}
            placeholder="Who is the top scorer?"
            value={question}
          />
          <Button aria-label="Ask question" disabled={asking || !question.trim()} size="icon" type="submit">
            {asking ? <span className="loading-spinner" /> : <Send size={15} />}
          </Button>
        </form>
        {error && <p className="ask-error" role="alert">{error}</p>}
        {answer && <p className="ask-answer" role="status">{answer}</p>}
      </div>
    </section>
  )
}
