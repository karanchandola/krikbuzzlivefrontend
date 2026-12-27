import { describe, expect, it } from 'vitest'
import { isAdmin } from './permissions'

describe('isAdmin', () => {
  it('allows only users with the admin role', () => {
    expect(isAdmin({ role: 'admin' })).toBe(true)
    expect(isAdmin({ role: 'fan' })).toBe(false)
    expect(isAdmin({ role: 'moderator' })).toBe(false)
    expect(isAdmin(null)).toBe(false)
  })
})
