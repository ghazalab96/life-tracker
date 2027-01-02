import { describe, expect, it } from 'vitest'
import { REQUEST_FAILED } from '../api/request.ts'
import { homePath, toLogin } from './session.ts'

describe('homePath', () => {
  it('is the home page for a User', () => {
    expect(homePath('USER')).toBe('/home')
  })

  it('is the Administrator area for an Administrator', () => {
    expect(homePath('ADMINISTRATOR')).toBe('/admin')
  })
})

describe('toLogin', () => {
  it('leads to the login page without a time-out for "not_logged_in"', () => {
    expect(toLogin('not_logged_in')).toEqual({ to: '/login', replace: true })
  })

  it('leads to the login page with a time-out for "session_expired"', () => {
    expect(toLogin('session_expired')).toEqual({
      to: '/login',
      replace: true,
      state: { timedOut: true },
    })
  })

  it.each(['too_many_attempts', REQUEST_FAILED])(
    'leads nowhere for "%s"',
    (error) => {
      expect(toLogin(error)).toBeUndefined()
    },
  )
})
