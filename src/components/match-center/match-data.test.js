import { describe, expect, it } from 'vitest'
import {
  ballLabel,
  chatAuthorName,
  commentaryText,
  displayScore,
  formatOvers,
  getTeam,
  getTeamInnings,
  mergeChatMessages,
  playerName,
  predictionForOver,
  recentBalls,
} from './match-data'

describe('match ball data formatting', () => {
  it('uses the total from structured run data', () => {
    expect(ballLabel({ runs: { batter: 2, extras: 1, total: 3 } })).toBe(3)
  })

  it('renders structured commentary text instead of the object', () => {
    expect(commentaryText({ commentary: { text: 'Driven through cover', status: 'complete' } }))
      .toBe('Driven through cover')
  })

  it('merges duplicate chat updates by persisted message id', () => {
    expect(mergeChatMessages(
      [{ _id: 'message-1', text: 'A boundary!' }],
      [{ _id: 'message-1', userName: 'KrikFan' }, { _id: 'message-2', text: 'Six!' }],
    )).toEqual([
      { _id: 'message-1', text: 'A boundary!', userName: 'KrikFan' },
      { _id: 'message-2', text: 'Six!' },
    ])
  })

  it('labels the current user as You and uses populated names for other authors', () => {
    expect(chatAuthorName({ user: 'user-1', userName: 'KrikFan' }, 'user-1')).toBe('You')
    expect(chatAuthorName({ user: { _id: 'user-2', userName: 'KrikFan' } }, 'user-1')).toBe('KrikFan')
    expect(chatAuthorName({ user: 'user-2' }, 'user-1')).toBe('Fan')
  })

  it('does not carry a locked prediction into a different over', () => {
    expect(predictionForOver({ bucket: '6-10', over: 6 }, 7)).toBeNull()
    expect(predictionForOver({ bucket: '0-5', over: '7' }, 7)).toEqual({ bucket: '0-5', over: '7' })
    expect(predictionForOver({ bucket: '11+' }, 7)).toEqual({ bucket: '11+' })
  })

  it('formats the current innings score and legal-ball over count', () => {
    const match = {
      currentInnings: 1,
      teams: [{ name: 'Mumbai', shortName: 'MUM' }, { name: 'Delhi', shortName: 'DEL' }],
      innings: [{ number: 1, battingTeam: 'MUM', runs: 121, wickets: 3, legalBalls: 69 }],
    }

    expect(displayScore(getTeam(match, 0), getTeamInnings(match, getTeam(match, 0)))).toBe('121/3 (11.3)')
    expect(formatOvers(69)).toBe('11.3')
  })

  it('keeps the most recent balls ordered by sequence and reads player names', () => {
    expect(recentBalls([{ seq: 4 }, { seq: 2 }, { seq: 3 }], 2).map((ball) => ball.seq)).toEqual([3, 4])
    expect(playerName({ playerId: 'player-1', name: 'Batter' })).toBe('Batter')
  })
})
