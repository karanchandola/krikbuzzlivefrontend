import { describe, expect, it } from 'vitest'
import { createMatchWebSocketUrl } from './websocket'

describe('match websocket URL', () => {
  it('uses the same-origin /ws proxy by default', () => {
    expect(createMatchWebSocketUrl('match-123', '', {
      host: 'localhost:5173',
      origin: 'http://localhost:5173',
      protocol: 'http:',
    })).toBe('ws://localhost:5173/ws?matchId=match-123')
  })

  it('sends the match id as a query parameter to the backend websocket path', () => {
    expect(createMatchWebSocketUrl('match 123', 'http://localhost:8000', {
      host: 'localhost:5173',
      origin: 'http://localhost:5173',
      protocol: 'http:',
    })).toBe('ws://localhost:8000/ws?matchId=match+123')
  })

  it('accepts a host and port without a protocol', () => {
    expect(createMatchWebSocketUrl('match-123', 'localhost:8000/ws', {
      host: 'localhost:5173',
      origin: 'http://localhost:5173',
      protocol: 'http:',
    })).toBe('ws://localhost:8000/ws?matchId=match-123')
  })

  it('reports malformed WebSocket protocols with a configuration hint', () => {
    expect(() => createMatchWebSocketUrl('match-123', 'ws:/localhost:8000/ws', {
      host: 'localhost:5173',
      origin: 'http://localhost:5173',
      protocol: 'http:',
    })).toThrow('VITE_WS_URL must be a complete ws:// or wss:// URL.')
  })
})
