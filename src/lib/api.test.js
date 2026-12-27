import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { api, clearAccessToken, storeAccessToken } from './api'

function createSessionStorage() {
  const values = new Map()
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: (key) => values.delete(key),
  }
}

describe('API bearer-token handling', () => {
  beforeEach(() => {
    vi.stubGlobal('window', { sessionStorage: createSessionStorage() })
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('attaches the stored token to API requests', async () => {
    storeAccessToken('test-access-token')
    let authorization

    await api.get('/matches', {
      adapter: async (config) => {
        authorization = config.headers.get('Authorization')
        return {
          config,
          data: { matches: [] },
          headers: {},
          status: 200,
          statusText: 'OK',
        }
      },
    })

    expect(authorization).toBe('Bearer test-access-token')
  })

  it('removes the token when a user signs out', () => {
    storeAccessToken('test-access-token')
    clearAccessToken()

    expect(window.sessionStorage.getItem('krikbuzz:access-token')).toBeNull()
  })
})
