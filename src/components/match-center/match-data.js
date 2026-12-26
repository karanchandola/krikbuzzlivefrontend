export const mobileTabs = [
  { id: 'commentary', label: 'Commentary' },
  { id: 'chat', label: 'Live chat' },
  { id: 'leaderboard', label: 'Leaderboard' },
  { id: 'picks', label: 'My picks' },
]

export function toList(payload, keys = []) {
  if (Array.isArray(payload)) return payload
  for (const key of keys) {
    if (Array.isArray(payload?.[key])) return payload[key]
  }
  return []
}

export function mergeChatMessages(...groups) {
  const messages = []
  const indexById = new Map()

  for (const message of groups.flat()) {
    const id = message?._id ?? message?.id
    if (id == null) {
      messages.push(message)
      continue
    }

    const key = String(id)
    const existingIndex = indexById.get(key)
    if (existingIndex === undefined) {
      indexById.set(key, messages.length)
      messages.push(message)
    } else {
      messages[existingIndex] = { ...messages[existingIndex], ...message }
    }
  }

  return messages.slice(-150)
}

export function chatAuthorName(message, currentUserId) {
  const author = message?.user
  const authorId = typeof author === 'string'
    ? author
    : author?._id ?? author?.id ?? message?.userId

  if (currentUserId != null && authorId != null && String(authorId) === String(currentUserId)) {
    return 'You'
  }

  const name = message?.userName
    || message?.username
    || message?.displayName
    || (typeof author === 'object' && author !== null
      ? author.userName || author.username || author.displayName || author.name
      : null)

  return typeof name === 'string' && name.trim() ? name : 'Fan'
}

export function getTeam(match, index) {
  const team = match?.teams?.[index] || (index === 0 ? match?.homeTeam : match?.awayTeam)
  if (typeof team === 'string') return { name: team, score: '' }
  return team || { name: index === 0 ? 'Team one' : 'Team two' }
}

export function getCurrentInnings(match) {
  const innings = Array.isArray(match?.innings) ? match.innings : []
  const current = innings.find((item) => Number(item.number) === Number(match?.currentInnings))
  return current || [...innings].reverse().find((item) => !item.completed) || innings.at(-1) || null
}

export function getTeamInnings(match, team) {
  const innings = Array.isArray(match?.innings) ? match.innings : []
  const teamValues = [team?._id, team?.id, team?.name, team?.shortName]
    .filter((value) => value != null)
    .map((value) => String(value).toLowerCase())

  const teamInnings = innings.filter((item) => {
    const battingTeam = item.battingTeam
    const battingValues = typeof battingTeam === 'object' && battingTeam !== null
      ? [battingTeam._id, battingTeam.id, battingTeam.name, battingTeam.shortName]
      : [battingTeam]
    return battingValues
      .filter((value) => value != null)
      .some((value) => teamValues.includes(String(value).toLowerCase()))
  })

  return teamInnings.sort((left, right) => Number(left.number) - Number(right.number)).at(-1) || null
}

export function formatOvers(legalBalls) {
  const balls = Number(legalBalls)
  if (!Number.isInteger(balls) || balls < 0) return null
  return `${Math.floor(balls / 6)}.${balls % 6}`
}

export function recentBalls(balls, limit = 6) {
  return [...balls]
    .sort((left, right) => {
      const leftSequence = Number(left?.seq)
      const rightSequence = Number(right?.seq)
      if (Number.isFinite(leftSequence) && Number.isFinite(rightSequence)) {
        return leftSequence - rightSequence
      }
      return Date.parse(left?.createdAt || left?.time || '') - Date.parse(right?.createdAt || right?.time || '')
    })
    .slice(-limit)
}

export function displayScore(team, innings) {
  const score = typeof team.score === 'object' && team.score !== null ? team.score : {}
  if (team.scoreText && innings?.runs == null) return team.scoreText
  const runs = innings?.runs ?? team.runs ?? score.runs ?? (typeof team.score === 'object' ? undefined : team.score)
  if (runs === undefined || runs === null || runs === '') return '—'
  const wicketCount = innings?.wickets ?? team.wickets ?? score.wickets
  const legalBalls = innings?.legalBalls ?? team.legalBalls ?? score.legalBalls
  const overCount = innings?.overs ?? team.overs ?? score.overs ?? formatOvers(legalBalls)
  const wickets = wicketCount === undefined || wicketCount === null ? '' : `/${wicketCount}`
  const overs = overCount ? ` (${overCount})` : ''
  return `${runs}${wickets}${overs}`
}

export function ballLabel(ball) {
  if (ball?.label) return ball.label
  if (ball?.isWicket || ball?.wicket || /wicket|out/i.test(ball?.event || '')) return 'W'
  if (ball?.isWide || ball?.extras?.type === 'wide') return 'WD'
  if (ball?.isNoBall || ball?.extras?.type === 'no-ball') return 'NB'

  const runs = ball?.runs
  if (runs !== undefined && runs !== null) {
    if (typeof runs !== 'object') return runs
    if (runs.total !== undefined && runs.total !== null) return runs.total

    const batter = Number(runs.batter)
    const extras = Number(runs.extras)
    if (Number.isFinite(batter) && Number.isFinite(extras)) return batter + extras
  }

  const value = ball?.totalRuns ?? ball?.value ?? '·'
  if (typeof value !== 'object' || value === null) return value
  return value.total ?? value.runs ?? '·'
}

export function ballTone(value) {
  if (String(value).toUpperCase() === 'W') return 'ball-wicket'
  if (Number(value) === 4 || Number(value) === 6) return 'ball-boundary'
  return ''
}

export function commentaryText(ball) {
  const value = ball.aiCommentary || ball.commentary || ball.description || ball.text
  if (typeof value === 'string' || typeof value === 'number') return String(value)
  if (value && typeof value === 'object') {
    const text = value.text || value.message || value.commentary
    if (typeof text === 'string' || typeof text === 'number') return String(text)
  }
  return 'Ball update received.'
}

export function overNumber(match) {
  const openOver = match?.openOver
  if (typeof openOver === 'number') return openOver
  if (typeof openOver === 'string') return Number.parseInt(openOver, 10) || match?.currentOver || 1
  return openOver?.over ?? openOver?.number ?? match?.currentOver ?? 1
}

export function predictionForOver(prediction, currentOver) {
  if (!prediction) return null

  const predictionOver = prediction.overNumber ?? prediction.over
  if (predictionOver == null) return prediction

  const targetOver = Number(currentOver)
  return Number.isFinite(targetOver) && Number(predictionOver) === targetOver
    ? prediction
    : null
}

export function playerName(player) {
  if (typeof player === 'string') return player
  return player?.name || player?.fullName || player?.shortName || player?.userName || ''
}

export function isPredictionOpen(match) {
  const openOver = match?.openOver
  if (!openOver) return false
  if (typeof openOver === 'object' && (openOver.closed || /closed/i.test(openOver.status || ''))) return false
  return true
}
