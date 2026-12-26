import { afterEach, describe, expect, it, vi } from 'vitest'
import { api } from './api'
import { fetchCurrentUser } from './auth'

afterEach(() => {
  vi.restoreAllMocks()
})

describe('current-user session check', () => {
  it('treats an expired or missing cookie as a signed-out session', async () => {
    vi.spyOn(api, 'get').mockRejectedValueOnce({ response: { status: 401 } })

    await expect(fetchCurrentUser()).resolves.toBeNull()
  })

  it('does not hide non-authentication request failures', async () => {
    const networkError = new Error('Network unavailable')
    vi.spyOn(api, 'get').mockRejectedValueOnce(networkError)

    await expect(fetchCurrentUser()).rejects.toBe(networkError)
  })
})
