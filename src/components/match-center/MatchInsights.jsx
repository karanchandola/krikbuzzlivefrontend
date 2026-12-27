import { useEffect, useRef, useState } from 'react'
import { Bot, Mic, MicOff, Send, Sparkles } from 'lucide-react'
import { Button } from '../ui/button'

export function MatchInsights({ summaries = [], onAsk, asking, answer, error }) {
  const [question, setQuestion] = useState('')
  const [listening, setListening] = useState(false)
  const [voiceError, setVoiceError] = useState('')
  const recognitionRef = useRef(null)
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

  useEffect(() => () => recognitionRef.current?.stop(), [])

  function toggleVoiceInput() {
    if (recognitionRef.current) {
      recognitionRef.current.stop()
      return
    }

    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition
    if (!SpeechRecognition) {
      setVoiceError('Voice input is not supported by this browser. Type your question instead.')
      return
    }

    setVoiceError('')
    const recognition = new SpeechRecognition()
    recognition.lang = 'en-IN'
    recognition.interimResults = false
    recognition.maxAlternatives = 1
    recognition.onstart = () => setListening(true)
    recognition.onresult = (event) => {
      const spokenQuestion = event.results[0]?.[0]?.transcript?.trim()
      if (spokenQuestion) {
        setQuestion(spokenQuestion)
        if (!asking) void onAsk(spokenQuestion)
      }
    }
    recognition.onerror = (event) => {
      setVoiceError(event.error === 'not-allowed'
        ? 'Microphone access was denied. Allow access or type your question.'
        : 'Voice input stopped. Please try again or type your question.')
      recognitionRef.current = null
      setListening(false)
    }
    recognition.onend = () => {
      recognitionRef.current = null
      setListening(false)
    }
    recognitionRef.current = recognition
    try {
      recognition.start()
    } catch {
      recognitionRef.current = null
      setListening(false)
      setVoiceError('Could not start voice input. Please try again or type your question.')
    }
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
          <Button
            aria-label={listening ? 'Stop voice input' : 'Ask by voice'}
            aria-pressed={listening}
            className={listening ? 'ask-voice-listening' : ''}
            disabled={asking}
            onClick={toggleVoiceInput}
            size="icon"
            type="button"
            variant="outline"
          >
            {listening ? <MicOff size={15} /> : <Mic size={15} />}
          </Button>
          <Button aria-label="Ask question" disabled={asking || !question.trim()} size="icon" type="submit">
            {asking ? <span className="loading-spinner" /> : <Send size={15} />}
          </Button>
        </form>
        {listening && <p className="ask-voice-status" role="status">Listening — ask a question about this match.</p>}
        {voiceError && <p className="ask-error" role="alert">{voiceError}</p>}
        {error && <p className="ask-error" role="alert">{error}</p>}
        {answer && <p className="ask-answer" role="status">{answer}</p>}
      </div>
    </section>
  )
}
