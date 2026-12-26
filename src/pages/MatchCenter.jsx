import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ChevronDown, LockKeyhole, MessageCircle, Radio, Sparkles, Target, Trophy } from 'lucide-react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { useSelector } from 'react-redux'
import { Button } from '../components/ui/button'
import { ChatPanel, CommentaryPanel, LeaderboardPanel, PicksPanel, TabButton, WorkspaceHeading } from '../components/match-center/MatchPanels'
import { PredictionCard } from '../components/match-center/PredictionCard'
import { Scoreboard } from '../components/match-center/Scoreboard'
import { displayScore, getTeam, mergeChatMessages, mobileTabs, overNumber, predictionForOver, toList } from '../components/match-center/match-data'
import { api, getErrorMessage, unwrap } from '../lib/api'
import { createMatchWebSocketUrl } from '../lib/websocket'

export function MatchCenter() {
  const { matchId } = useParams()
  const location = useLocation()
  const navigate = useNavigate()
  const isAuthenticated = useSelector((state) => state.auth.isAuthenticated)
  const currentUser = useSelector((state) => state.auth.user)
  const currentUserId = currentUser?._id || currentUser?.id || currentUser?.userId
  const [match, setMatch] = useState(null)
  const [balls, setBalls] = useState([])
  const [picks, setPicks] = useState([])
  const [leaderboard, setLeaderboard] = useState([])
  const [messages, setMessages] = useState([])
  const [loading, setLoading] = useState(true)
  const [ballsLoading, setBallsLoading] = useState(true)
  const [panelErrors, setPanelErrors] = useState({})
  const [predictionError, setPredictionError] = useState('')
  const [chatError, setChatError] = useState('')
  const [savingPrediction, setSavingPrediction] = useState(false)
  const [sendingChat, setSendingChat] = useState(false)
  const [lockedPrediction, setLockedPrediction] = useState(null)
  const [mobileTab, setMobileTab] = useState('commentary')
  const [leftTab, setLeftTab] = useState('commentary')
  const [rightTab, setRightTab] = useState('chat')
  const [scorePulse, setScorePulse] = useState('')
  const [toast, setToast] = useState('')
  const previousScore = useRef('')

  const fetchMatch = useCallback(async () => {
    try {
      const payload = unwrap(await api.get(`/matches/${matchId}`))
      const nextMatch = payload?.match || payload
      const first = getTeam(nextMatch, 0)
      const second = getTeam(nextMatch, 1)
      const signature = `${displayScore(first)}:${displayScore(second)}`

      if (previousScore.current && signature !== previousScore.current) {
        setScorePulse(String(Date.now()))
        window.setTimeout(() => setScorePulse(''), 900)
      }

      previousScore.current = signature
      setMatch(nextMatch)
      setPanelErrors((current) => ({ ...current, match: '' }))
    } catch (error) {
      setPanelErrors((current) => ({ ...current, match: getErrorMessage(error, 'Could not load this match.') }))
    } finally {
      setLoading(false)
    }
  }, [matchId])

  const fetchBalls = useCallback(async () => {
    try {
      const payload = unwrap(await api.get(`/matches/${matchId}/balls`))
      setBalls(toList(payload, ['balls', 'deliveries', 'commentary']))
      setPanelErrors((current) => ({ ...current, balls: '' }))
    } catch (error) {
      setPanelErrors((current) => ({ ...current, balls: getErrorMessage(error, 'Ball-by-ball updates are unavailable.') }))
    } finally {
      setBallsLoading(false)
    }
  }, [matchId])

  const fetchPanel = useCallback(async (key, path, keys) => {
    if (!isAuthenticated && key === 'picks') return

    try {
      const payload = unwrap(await api.get(path))
      const rows = toList(payload, keys)
      if (key === 'picks') setPicks(rows)
      if (key === 'leaderboard') setLeaderboard(rows)
      if (key === 'chat') setMessages((current) => mergeChatMessages(rows, current))
      setPanelErrors((current) => ({ ...current, [key]: '' }))
    } catch (error) {
      const message = key === 'chat' && error?.response?.status === 404
        ? 'Chat history route not found: GET /matches/:matchId/chat. Check the backend chat route and mount path.'
        : getErrorMessage(error, `Could not load ${key}.`)
      setPanelErrors((current) => ({ ...current, [key]: message }))
    }
  }, [isAuthenticated])

  const refreshPredictionPanels = useCallback(() => {
    fetchPanel('leaderboard', `/predictions/${matchId}/leaderboard`, ['leaderboard', 'entries', 'users'])
    fetchPanel('picks', `/predictions/${matchId}/my-predictions`, ['predictions', 'picks'])
  }, [fetchPanel, matchId])

  const refreshLiveData = useCallback(() => {
    fetchMatch()
    fetchBalls()
  }, [fetchMatch, fetchBalls])

  useEffect(() => {
    setLoading(true)
    setBallsLoading(true)
    previousScore.current = ''
    setMatch(null)
    setBalls([])
    setPicks([])
    setLeaderboard([])
    setMessages([])
    refreshLiveData()
    refreshPredictionPanels()
    fetchPanel('chat', `/chat/${matchId}?limit=150`, ['messages', 'chat'])

    const poll = window.setInterval(refreshLiveData, 10000)
    return () => window.clearInterval(poll)
  }, [matchId, refreshLiveData, refreshPredictionPanels, fetchPanel])

  useEffect(() => {
    let socket
    try {
      socket = new WebSocket(createMatchWebSocketUrl(matchId, import.meta.env.VITE_WS_URL))
      socket.onopen = () => {
        setPanelErrors((current) => ({ ...current, websocket: '' }))
      }
      socket.onerror = () => {
        setPanelErrors((current) => ({
          ...current,
          websocket: 'Live connection failed; scores will keep refreshing every 10 seconds.',
        }))
      }
      socket.onclose = (event) => {
        if (event.code !== 1000) {
          setPanelErrors((current) => ({
            ...current,
            websocket: event.reason || `Live connection closed (${event.code}); scores will keep refreshing.`,
          }))
        }
      }
      socket.onmessage = (event) => {
        try {
          const message = JSON.parse(event.data)
          const type = String(message.type || message.event || '').toLowerCase()

          if (type.includes('chat')) {
            setMessages((current) => mergeChatMessages(current, [message.data || message]))
          } else {
            refreshLiveData()
            const normalizedType = type.replace(/[-_\s]/g, '')
            if (['overscored', 'inningsend', 'matchend'].some((eventType) => normalizedType.includes(eventType))) {
              refreshPredictionPanels()
            }
            const text = type.includes('wicket') ? 'WICKET! What a moment.' : type.includes('six') ? 'SIX! Into the stands.' : type.includes('four') ? 'FOUR! That raced away.' : ''
            if (text) {
              setToast(text)
              window.setTimeout(() => setToast(''), 2600)
            }
          }
        } catch {
          setPanelErrors((current) => ({ ...current, websocket: 'Received an unreadable live update.' }))
        }
      }
    } catch (error) {
      setPanelErrors((current) => ({
        ...current,
        websocket: getErrorMessage(error, 'Live connection could not be opened; using periodic updates.'),
      }))
    }

    return () => socket?.close(1000, 'Match page left')
  }, [matchId, refreshLiveData, refreshPredictionPanels])

  const currentOver = overNumber(match)
  const locked = useMemo(
    () => predictionForOver(lockedPrediction, currentOver) || predictionForOver(match?.myPrediction, currentOver),
    [lockedPrediction, match, currentOver],
  )
  const loginToMatch = () => navigate('/login', { state: { from: location.pathname } })

  async function submitPrediction(bucket) {
    if (!isAuthenticated) return loginToMatch()

    setPredictionError('')
    setSavingPrediction(true)
    try {
      const submittedOver = overNumber(match)
      const payload = unwrap(await api.post('/predictions', {
        matchId,
        over: submittedOver,
        bucket,
      }))
      const responsePrediction = payload?.prediction || payload || { bucket }
      const prediction = {
        ...responsePrediction,
        over: responsePrediction.over ?? responsePrediction.overNumber ?? submittedOver,
      }
      setLockedPrediction(prediction)
      setPicks((current) => [prediction, ...current])
      setToast(`Call locked: ${bucket} runs`)
      window.setTimeout(() => setToast(''), 2600)
    } catch (error) {
      setPredictionError(getErrorMessage(error, 'Your call could not be saved. Please try again.'))
    } finally {
      setSavingPrediction(false)
    }
  }

  async function sendMessage(text) {
    if (!isAuthenticated) return loginToMatch()

    setChatError('')
    setSendingChat(true)
    try {
      const payload = unwrap(await api.post(`/chat/${matchId}`, { text }))
      const sent = payload?.message || payload || { message: text, userName: 'You', createdAt: new Date().toISOString() }
      setMessages((current) => mergeChatMessages(current, [sent]))
    } catch (error) {
      const message = error?.response?.status === 404
        ? `Chat send route not found: POST /chat/:matchId. Check the backend chat route and mount path. {error: ${error.message}}`
        : getErrorMessage(error, 'Your message could not be sent.')
      setChatError(message)
    } finally {
      setSendingChat(false)
    }
  }

  const matchError = panelErrors.match
  const displayedTab = mobileTabs.find((tab) => tab.id === mobileTab)

  if (loading && !match) {
    return <div className="match-loading page-shell"><span className="loading-spinner" /> Setting up your front-row seat…</div>
  }

  return (
    <div className="match-page">
      <div className="match-sticky-zone">
        {match && <Scoreboard match={match} balls={balls} pulseKey={scorePulse} />}
        {match && <PredictionCard match={match} saving={savingPrediction} locked={locked} onPredict={submitPrediction} error={predictionError} onLogin={loginToMatch} />}
      </div>
      {panelErrors.websocket && <div className="websocket-warning page-shell" role="status">{panelErrors.websocket}</div>}
      {matchError && <div className="match-load-error page-shell"><div className="notice notice-error" role="alert">{matchError}</div><Button variant="outline" onClick={refreshLiveData}>Try again</Button></div>}
      {!match && !matchError && <div className="match-loading page-shell">Match details are not available yet.</div>}

      {match && (
        <>
          {toast && <div className="live-toast" role="status"><Sparkles size={16} />{toast}</div>}
          <div className="mobile-workspace-tabs" role="tablist" aria-label="Match workspace">
            {mobileTabs.map((tab) => <button key={tab.id} type="button" role="tab" aria-selected={mobileTab === tab.id} className={mobileTab === tab.id ? 'active' : ''} onClick={() => setMobileTab(tab.id)}>{tab.label}{tab.id === 'chat' && messages.length > 0 && <span className="tab-count">{messages.length}</span>}</button>)}
          </div>
          <div className="match-workspace">
            <section className="workspace-column workspace-primary">
              <div className="desktop-workspace-tabs">
                <WorkspaceHeading title="The over, ball by ball">
                  <div className="segmented-tabs">
                    <TabButton active={leftTab === 'commentary'} onClick={() => setLeftTab('commentary')} icon={Radio}>Commentary</TabButton>
                    <TabButton active={leftTab === 'picks'} onClick={() => setLeftTab('picks')} icon={Target}>My picks</TabButton>
                  </div>
                </WorkspaceHeading>
              </div>
              <div className={`workspace-panel desktop-panel${leftTab === 'commentary' ? ' panel-visible' : ''}`}>
                <CommentaryPanel balls={balls} loading={ballsLoading} error={panelErrors.balls} />
              </div>
              <div className={`workspace-panel desktop-panel${leftTab === 'picks' ? ' panel-visible' : ''}`}>
                <PicksPanel picks={picks} loading={false} error={!isAuthenticated ? '' : panelErrors.picks} />
                {!isAuthenticated && <div className="guest-panel-prompt"><LockKeyhole size={14} /> <Link to="/login" state={{ from: location.pathname }}>Sign in to see your picks</Link></div>}
              </div>
            </section>
            <aside className="workspace-column workspace-secondary">
              <div className="desktop-workspace-tabs">
                <WorkspaceHeading title={rightTab === 'chat' ? 'The fan huddle' : 'Match leaderboard'}>
                  <div className="segmented-tabs">
                    <TabButton active={rightTab === 'chat'} onClick={() => setRightTab('chat')} icon={MessageCircle}>Chat</TabButton>
                    <TabButton active={rightTab === 'leaderboard'} onClick={() => setRightTab('leaderboard')} icon={Trophy}>Top fans</TabButton>
                  </div>
                </WorkspaceHeading>
              </div>
              <div className={`workspace-panel desktop-panel${rightTab === 'chat' ? ' panel-visible' : ''}`}>
                <ChatPanel messages={messages} onSend={sendMessage} sending={sendingChat} error={chatError || panelErrors.chat} authenticated={isAuthenticated} onLogin={loginToMatch} currentUserId={currentUserId} />
              </div>
              <div className={`workspace-panel desktop-panel${rightTab === 'leaderboard' ? ' panel-visible' : ''}`}>
                <LeaderboardPanel entries={leaderboard} loading={false} error={panelErrors.leaderboard} />
              </div>
            </aside>
            <section className="mobile-tab-content">
              <div className="mobile-panel-title"><span>{displayedTab?.id === 'chat' ? <MessageCircle size={17} /> : displayedTab?.id === 'leaderboard' ? <Trophy size={17} /> : displayedTab?.id === 'picks' ? <Target size={17} /> : <Radio size={17} />}</span><h2>{displayedTab?.label}</h2><ChevronDown size={16} /></div>
              {mobileTab === 'commentary' && <CommentaryPanel balls={balls} loading={ballsLoading} error={panelErrors.balls} />}
              {mobileTab === 'chat' && <ChatPanel messages={messages} onSend={sendMessage} sending={sendingChat} error={chatError || panelErrors.chat} authenticated={isAuthenticated} onLogin={loginToMatch} currentUserId={currentUserId} />}
              {mobileTab === 'leaderboard' && <LeaderboardPanel entries={leaderboard} loading={false} error={panelErrors.leaderboard} />}
              {mobileTab === 'picks' && (isAuthenticated ? <PicksPanel picks={picks} loading={false} error={panelErrors.picks} /> : <div className="guest-panel-prompt"><LockKeyhole size={14} /> <Link to="/login" state={{ from: location.pathname }}>Sign in to see your picks</Link></div>)}
            </section>
          </div>
        </>
      )}
      <footer className="match-footer"><span>KrikBuzzLive <i /> LIVE</span><span>Good cricket. Better company.</span></footer>
    </div>
  )
}
