import { describe, expect, it } from 'vitest'
import authReducer, { login, logout } from './authSlice'

describe('authentication store state', () => {
  it('marks a verified user session as authenticated', () => {
    const user = { _id: 'user-1', userName: 'fan' }
    const state = authReducer(undefined, login(user))

    expect(state).toMatchObject({
      authChecked: true,
      isAuthenticated: true,
      user,
    })
  })

  it('clears user state when the session is logged out', () => {
    const state = authReducer(
      { authChecked: true, isAuthenticated: true, user: { _id: 'user-1' } },
      logout(),
    )

    expect(state).toMatchObject({
      authChecked: true,
      isAuthenticated: false,
      user: null,
    })
  })
})
