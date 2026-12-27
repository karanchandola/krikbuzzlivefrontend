import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ChevronDown, LockKeyhole, MessageCircle, Radio, Sparkles, Target, Trophy } from 'lucide-react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { useSelector } from 'react-redux'
import { Button } from '../components/ui/button'
import { ChatPanel, CommentaryPanel, LeaderboardPanel, PicksPanel, TabButton, WorkspaceHeading } from '../components/match-center/MatchPanels'
import { PredictionCard } from '../components/match-center/PredictionCard'
import { Scoreboard } from '../components/match-center/Scoreboard'
import { MatchInsights } from '../components/match-center/MatchInsights'
import {
  applyBallScore,
  chatMessagesFromSocketEvent,
  displayScore,
  getCurrentInnings,
  getTeam,
  mergeBallUpdates,
  mergeChatMessages,
  mobileTabs,
  predictionForOver,
  predictionOverNumber,
  toList,
  updateBallCommentary,
} from '../components/match-center/match-data'
import { api, getErrorMessage, unwrap } from '../lib/api'
import { createMatchWebSocketUrl, reconnectDelay } from '../lib/websocket'

const WICKET_ALERT_PREFERENCE = 'krikbuzz:wicket-alerts-enabled'

function readWicketAlertPreference() {
  if (typeof window === 'undefined' || typeof Notification === 'undefined') return false
  try {
    return window.localStorage.getItem(WICKET_ALERT_PREFERENCE) === 'true'
      && Notification.permission === 'granted'
  } catch {
    return false
  }
}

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
  const [isOffline, setIsOffline] = useState(() => typeof navigator !== 'undefined' && !navigator.onLine)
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
  const [wicketAlertsEnabled, setWicketAlertsEnabled] = useState(readWicketAlertPreference)
  const [liveFeedReadyFor, setLiveFeedReadyFor] = useState(null)
  const [asking, setAsking] = useState(false)
  const [askAnswer, setAskAnswer] = useState('')
  const [askError, setAskError] = useState('')
  const previousScore = useRef('')
  const lastBallSeq = useRef(0)
  const socketConnected = useRef(false)
  const wicketAlertsEnabledRef = useRef(wicketAlertsEnabled)
  const toastTimer = useRef(null)

  useEffect(() => {
    wicketAlertsEnabledRef.current = wicketAlertsEnabled
  }, [wicketAlertsEnabled])

  useEffect(() => {
    const markOffline = () => setIsOffline(true)
    const markOnline = () => setIsOffline(false)
    window.addEventListener('offline', markOffline)
    window.addEventListener('online', markOnline)
    return () => {
      window.removeEventListener('offline', markOffline)
      window.removeEventListener('online', markOnline)
    }
  }, [])

  const showToast = useCallback((message) => {
    setToast(message)
    window.clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(() => setToast(''), 2600)
  }, [])

  const fetchMatch = useCallback(async () => {
    try {
      const response = await api.get(`/matches/${matchId}`)
      setIsOffline(response.headers['x-offline-cache'] === 'hit')
      const payload = unwrap(response)
      const nextMatch = payload?.match || payload
      const first = getTeam(nextMatch, 0)
      const second = getTeam(nextMatch, 1)
      const signature = `${displayScore(first)}:${displayScore(second)}`

      if (previousScore.current && signature !== previousScore.current) {
        setScorePulse(String(Date.now()))
        window.setTimeout(() => setScorePulse(''), 900)
      }

      previousScore.current = signature
      setMatch((current) => {
        const currentSeq = Number(current?.lastSeq) || 0
        const nextSeq = Number(nextMatch.lastSeq) || 0
        if (current && nextSeq < currentSeq) {
          return { ...nextMatch, lastSeq: currentSeq, innings: current.innings }
        }
        return nextMatch
      })
      setPanelErrors((current) => ({ ...current, match: '' }))
      return nextMatch
    } catch (error) {
      setPanelErrors((current) => ({ ...current, match: getErrorMessage(error, 'Could not load this match.') }))
      return null
    } finally {
      setLoading(false)
    }
  }, [matchId])

  const fetchBalls = useCallback(async (since = lastBallSeq.current) => {
    try {
      const cursor = Number.isInteger(Number(since)) ? Math.max(0, Number(since)) : 0
      const response = await api.get(`/matches/${matchId}/balls?since=${cursor}`)
      if (response.headers['x-offline-cache'] === 'hit') setIsOffline(true)
      const payload = unwrap(response)
      const updates = toList(payload, ['balls', 'deliveries', 'commentary'])
      const orderedUpdates = [...updates].sort((left, right) => (Number(left.seq) || 0) - (Number(right.seq) || 0))
      setBalls((current) => mergeBallUpdates(current, orderedUpdates))
      setMatch((current) => orderedUpdates.reduce((latestMatch, ball) => applyBallScore(latestMatch, ball), current))
      for (const ball of orderedUpdates) {
        lastBallSeq.current = Math.max(lastBallSeq.current, Number(ball.seq) || 0)
      }
      setPanelErrors((current) => ({ ...current, balls: '' }))
    } catch (error) {
      setPanelErrors((current) => ({ ...current, balls: getErrorMessage(error, 'Ball-by-ball updates are unavailable.') }))
    } finally {
      setBallsLoading(false)
    }
  }, [matchId])

  const fetchPanel = useCallback(async (key, path, keys) => {
    if (!isAuthenticated && ['picks', 'chat'].includes(key)) {
      setPanelErrors((current) => ({ ...current, [key]: '' }))
      return
    }

    try {
      const payload = unwrap(await api.get(path))
      const rows = toList(payload, keys)
      if (key === 'picks') {
        setPicks(rows)
        setPanelErrors((current) => ({ ...current, picks: '' }))
      }
      if (key === 'leaderboard') setLeaderboard(rows)
      if (key === 'chat') setMessages((current) => mergeChatMessages(rows, current))
      setPanelErrors((current) => ({ ...current, [key]: '' }))
    } catch (error) {
      if (key === 'picks') {
        setPanelErrors((current) => ({ ...current, picks: getErrorMessage(error, 'Could not load your predictions.') }))
      }
      const message = key === 'chat' && error?.response?.status === 429
        ? 'You\'re sending messages too quickly. Please wait a moment before trying again.'
        : getErrorMessage(error, `Could not load ${key}.`)
      setPanelErrors((current) => ({ ...current, [key]: message }))
    }
  }, [isAuthenticated])

  const refreshPredictionPanels = useCallback(() => {
    fetchPanel('leaderboard', `/matches/${matchId}/leaderboard`, ['leaderboard', 'entries', 'users'])
    fetchPanel('picks', `/matches/${matchId}/predictions`, ['predictions', 'picks'])
  }, [fetchPanel, matchId])

  const refreshLiveData = useCallback(() => {
    fetchMatch()
    fetchBalls()
  }, [fetchMatch, fetchBalls])

  useEffect(() => {
    setLoading(true)
    setBallsLoading(true)
    setLiveFeedReadyFor(null)
    previousScore.current = ''
    setMatch(null)
    setAskAnswer('')
    setAskError('')
    setBalls([])
    setPicks([])
    setLeaderboard([])
    setMessages([])
    lastBallSeq.current = 0
    let active = true
    const loadInitialBallWindow = async () => {
      const initialMatch = await fetchMatch()
      if (!active) return
      const lastSeq = Number(initialMatch?.lastSeq) || 0
      const cursor = Math.max(0, lastSeq - 150)
      lastBallSeq.current = cursor
      await fetchBalls(cursor)
      if (active) setLiveFeedReadyFor(matchId)
    }
    loadInitialBallWindow()
    refreshPredictionPanels()
    fetchPanel('chat', `/matches/${matchId}/chat?limit=150`, ['messages', 'chat'])

    const poll = window.setInterval(() => {
      if (!socketConnected.current) refreshLiveData()
    }, 10000)
    return () => {
      active = false
      window.clearInterval(poll)
    }
  }, [matchId, fetchMatch, fetchBalls, refreshLiveData, refreshPredictionPanels, fetchPanel])

  useEffect(() => {
    if (liveFeedReadyFor !== matchId) return undefined

    let disposed = false
    let socket
    let reconnectTimer
    let attempt = 0

    function scheduleReconnect() {
      if (disposed) return
      socketConnected.current = false
      const delay = reconnectDelay(attempt)
      attempt += 1
      setPanelErrors((current) => ({
        ...current,
        websocket: `Live connection lost; reconnecting in ${Math.ceil(delay / 1000)}s.`,
      }))
      reconnectTimer = window.setTimeout(connect, delay)
    }

    function connect() {
      if (disposed) return
      try {
        socket = new WebSocket(createMatchWebSocketUrl(
          matchId,
          import.meta.env.VITE_WS_URL,
          window.location,
          lastBallSeq.current,
        ))
      } catch (error) {
        setPanelErrors((current) => ({
          ...current,
          websocket: getErrorMessage(error, 'Live connection could not be opened; retrying.'),
        }))
        scheduleReconnect()
        return
      }

      socket.onopen = () => {
        if (disposed) {
          socket.close(1000, 'Match page left')
          return
        }
        socketConnected.current = true
        attempt = 0
        setPanelErrors((current) => ({ ...current, websocket: '' }))
      }
      socket.onerror = () => {
        socketConnected.current = false
      }
      socket.onclose = (event) => {
        socketConnected.current = false
        if (!disposed) {
          const reason = event.reason || `Live connection closed (${event.code}).`
          setPanelErrors((current) => ({ ...current, websocket: `${reason} Reconnecting…` }))
          scheduleReconnect()
        }
      }
      socket.onmessage = (event) => {
        try {
          const message = JSON.parse(event.data)
          const type = String(message.type || message.event || '').toLowerCase()
          const normalizedType = type.replace(/[-_\s]/g, '')
          const data = message.data || message
          const chatMessages = chatMessagesFromSocketEvent(message)

          if (chatMessages !== null) {
            setMessages((current) => mergeChatMessages(current, chatMessages))
          } else if (normalizedType === 'ballcommentary') {
            setBalls((current) => updateBallCommentary(current, data))
          } else if (normalizedType === 'ball') {
            setBalls((current) => mergeBallUpdates(current, [data]))
            lastBallSeq.current = Math.max(lastBallSeq.current, Number(data.seq) || 0)
            setMatch((current) => applyBallScore(current, data))

            const wicket = data.wicket || data.isWicket
            const batter = data.wicket?.playerOut?.name || data.batter?.name || 'A batter'
            const runs = Number(data.runs?.batter ?? data.runs?.total ?? data.totalRuns)
            const moment = wicket
              ? `${batter} is out!`
              : runs === 6 ? 'SIX! Into the stands.'
                : runs === 4 ? 'FOUR! That raced away.'
                  : ''
            if (moment) showToast(moment)

            if (
              wicket
              && wicketAlertsEnabledRef.current
              && typeof Notification !== 'undefined'
              && Notification.permission === 'granted'
              && document.visibilityState === 'hidden'
            ) {
              try {
                const notification = new Notification(`Wicket! ${match?.title || 'KrikBuzz Live'}`, {
                  body: moment,
                  icon: '/favicon.svg',
                  tag: `wicket-${matchId}-${data.seq ?? Date.now()}`,
                })
                notification.onclick = () => {
                  window.focus()
                  notification.close()
                }
              } catch (error) {
                console.error('Could not display wicket notification:', error)
                showToast('Wicket! Browser notifications are unavailable in this context.')
              }
            }
          } else if (normalizedType === 'inningssummary') {
            setMatch((current) => current ? {
              ...current,
              summaries: [
                ...(current.summaries || []).filter((item) => item.cycle !== data.cycle || item.innings !== data.innings),
                data,
              ],
            } : current)
          } else if (['overscored', 'inningsend', 'matchend'].some((eventType) => normalizedType.includes(eventType))) {
            fetchMatch()
            refreshPredictionPanels()
          } else {
            refreshLiveData()
          }
        } catch {
          setPanelErrors((current) => ({ ...current, websocket: 'Received an unreadable live update.' }))
        }
      }
    }

    connect()
    return () => {
      disposed = true
      window.clearTimeout(reconnectTimer)
      socketConnected.current = false
      socket?.close(1000, 'Match page left')
    }
  }, [liveFeedReadyFor, matchId, fetchMatch, refreshLiveData, refreshPredictionPanels, showToast, match?.title])

  async function toggleWicketAlerts() {
    if (wicketAlertsEnabled) {
      wicketAlertsEnabledRef.current = false
      setWicketAlertsEnabled(false)
      try {
        window.localStorage.setItem(WICKET_ALERT_PREFERENCE, 'false')
      } catch (error) {
        console.error('Could not save wicket alert preference:', error)
      }
      showToast('Wicket alerts turned off.')
      return
    }

    if (typeof Notification === 'undefined') {
      showToast('This browser does not support wicket notifications.')
      return
    }

    let permission
    try {
      permission = Notification.permission === 'default'
        ? await Notification.requestPermission()
        : Notification.permission
    } catch (error) {
      console.error('Could not request notification permission:', error)
      showToast('Could not request browser notification permission.')
      return
    }

    if (permission !== 'granted') {
      showToast(permission === 'denied'
        ? 'Allow notifications for this site in your browser settings.'
        : 'Wicket alerts were not enabled.')
      return
    }

    wicketAlertsEnabledRef.current = true
    setWicketAlertsEnabled(true)
    try {
      window.localStorage.setItem(WICKET_ALERT_PREFERENCE, 'true')
    } catch (error) {
      console.error('Could not save wicket alert preference:', error)
    }
    showToast('Wicket alerts enabled on this device while the match is open.')
  }

  const targetOver = predictionOverNumber(match)
  useEffect(() => {
    const savedPrediction = picks.find((pick) => {
      const predictionOver = pick.overNumber ?? pick.over ?? pick.prediction?.overNumber ?? pick.prediction?.over
      return predictionOver != null && Number(predictionOver) === Number(targetOver)
    })

    if (savedPrediction) setLockedPrediction(savedPrediction)
  }, [picks, targetOver])

  const locked = useMemo(
    () => predictionForOver(lockedPrediction, targetOver) || predictionForOver(match?.myPrediction, targetOver),
    [lockedPrediction, match, targetOver],
  )
  const loginToMatch = () => navigate('/login', { state: { from: location.pathname } })

  async function submitPrediction(bucket) {
    if (!isAuthenticated) return loginToMatch()

    setPredictionError('')
    setSavingPrediction(true)
    try {
      const submittedOver = predictionOverNumber(match)
      const innings = getCurrentInnings(match)
      const payload = unwrap(await api.post(`/matches/${matchId}/predictions`, {
        innings: innings.number,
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
      if (error?.response?.status === 409) {
        const existing = error.response.data?.prediction
          || error.response.data?.data?.prediction
          || error.response.data?.existingPrediction
        if (existing) {
          const prediction = {
            ...existing,
            over: existing.over ?? existing.overNumber ?? predictionOverNumber(match),
          }
          setLockedPrediction(prediction)
          setPicks((current) => [prediction, ...current])
        }
        refreshPredictionPanels()
        setPredictionError('You already submitted a prediction for this over.')
      } else {
        setPredictionError(getErrorMessage(error, 'Your call could not be saved. Please try again.'))
      }
    } finally {
      setSavingPrediction(false)
    }
  }

  async function sendMessage(text) {
    if (!isAuthenticated) return loginToMatch()

    setChatError('')
    setSendingChat(true)
    try {
      const payload = unwrap(await api.post(`/matches/${matchId}/chat`, { text }))
      const sent = payload?.message || payload || { message: text, userName: 'You', createdAt: new Date().toISOString() }
      setMessages((current) => mergeChatMessages(current, [sent]))
    } catch (error) {
      const message = error?.response?.status === 429
        ? `You're sending messages too quickly. Please wait a moment before trying again.`
        : getErrorMessage(error, 'Your message could not be sent.')
      setChatError(message)
    } finally {
      setSendingChat(false)
    }
  }

  async function askMatch(question) {
    setAsking(true)
    setAskError('')
    setAskAnswer('')
    try {
      const payload = unwrap(await api.post(`/matches/${matchId}/ask`, { question }))
      setAskAnswer(payload?.answer || 'I can’t answer that from the match data I have.')
    } catch (error) {
      setAskError(getErrorMessage(error, 'The match assistant is unavailable right now.'))
    } finally {
      setAsking(false)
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
        {match && (
          <Scoreboard
            match={match}
            balls={balls}
            pulseKey={scorePulse}
            wicketAlertsEnabled={wicketAlertsEnabled}
            onToggleWicketAlerts={toggleWicketAlerts}
          />
        )}
        {match && <PredictionCard match={match} saving={savingPrediction} locked={locked} onPredict={submitPrediction} error={predictionError} onLogin={loginToMatch} />}
      </div>
      {isOffline && <div className="offline-warning page-shell" role="status">You’re offline. Showing the last scorecard saved on this device; live updates will resume when you reconnect.</div>}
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
          <MatchInsights summaries={match.summaries} onAsk={askMatch} asking={asking} answer={askAnswer} error={askError} />
        </>
      )}
      <footer className="match-footer"><span>KrikBuzzLive <i /> LIVE</span><span>Good cricket. Better company.</span></footer>
    </div>
  )
}
