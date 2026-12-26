import { afterEach, describe, expect, it, vi } from 'vitest'
import { api, authSessionExpiredEvent } from './api'

const originalAdapter = api.defaults.adapter

function success(config, data = {}, status = 200) {
  return { config, data, headers: {}, status, statusText: 'OK' }
}

function unauthorized(config, data = {}, status = 401) {
  const error = new Error('Unauthorized')
  error.config = config
  error.response = { config, data, headers: {}, status, statusText: 'Unauthorized' }
  return error
}

afterEach(() => {
  api.defaults.adapter = originalAdapter
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('API access-token refresh', () => {
  it('refreshes and retries a request once after an unauthorized response', async () => {
    let protectedCalls = 0
    let refreshCalls = 0

    api.defaults.adapter = vi.fn(async (config) => {
      if (config.url.endsWith('/users/refresh-token')) {
        refreshCalls += 1
        return success(config)
      }

      protectedCalls += 1
      if (!config._retry) throw unauthorized(config)
      return success(config, { ok: true })
    })

    await expect(api.get('/protected')).resolves.toMatchObject({ data: { ok: true } })
    expect(protectedCalls).toBe(2)
    expect(refreshCalls).toBe(1)
  })

  it('refreshes when the backend reports a missing access token code', async () => {
    let protectedCalls = 0

    api.defaults.adapter = vi.fn(async (config) => {
      if (config.url.endsWith('/users/refresh-token')) return success(config)
      protectedCalls += 1
      if (!config._retry) throw unauthorized(config, { code: 'ACCESS_TOKEN_MISSING' }, 400)
      return success(config, { ok: true })
    })

    await expect(api.get('/protected')).resolves.toMatchObject({ data: { ok: true } })
    expect(protectedCalls).toBe(2)
  })

  it('shares one refresh request between concurrent unauthorized requests', async () => {
    let refreshCalls = 0

    api.defaults.adapter = vi.fn(async (config) => {
      if (config.url.endsWith('/users/refresh-token')) {
        refreshCalls += 1
        await new Promise((resolve) => setTimeout(resolve, 0))
        return success(config)
      }

      if (!config._retry) throw unauthorized(config)
      return success(config, { ok: true })
    })

    await Promise.all([api.get('/first'), api.get('/second')])
    expect(refreshCalls).toBe(1)
  })

  it('logs out when the refresh token is rejected', async () => {
    const dispatchEvent = vi.fn()
    vi.stubGlobal('window', { dispatchEvent })
    api.defaults.adapter = vi.fn(async (config) => {
      if (config.url.endsWith('/users/refresh-token')) throw unauthorized(config)
      throw unauthorized(config)
    })

    await expect(api.get('/protected')).rejects.toMatchObject({
      response: { status: 401 },
    })
    expect(dispatchEvent).toHaveBeenCalledWith(expect.objectContaining({ type: authSessionExpiredEvent }))
  })
})
