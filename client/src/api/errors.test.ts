// UNIT tests: turning any error into words a user can understand.

import { AxiosError, AxiosHeaders } from 'axios'
import { describe, expect, test } from 'vitest'
import { getErrorMessage, getFieldErrors } from './errors'

const config = { headers: new AxiosHeaders() }
const withResponse = (status: number, data: unknown) =>
  new AxiosError('failed', undefined, config, undefined, { status, statusText: '', headers: {}, config, data })

describe('getErrorMessage', () => {
  test("uses the server's message when there is one", () => {
    expect(getErrorMessage(withResponse(401, { message: 'Invalid email or password' }))).toBe('Invalid email or password')
  })

  test('falls back to the status code when the server sent no message', () => {
    expect(getErrorMessage(withResponse(502, ''))).toBe('Request failed (502)')
  })

  test('explains a network failure (server down / offline)', () => {
    const noResponse = new AxiosError('Network Error', 'ERR_NETWORK', config)
    expect(getErrorMessage(noResponse)).toBe('Cannot reach the server. Check your connection.')
  })

  test('anything that is not an HTTP error gets a generic message', () => {
    expect(getErrorMessage(new TypeError('x is undefined'))).toBe('Something went wrong')
  })
})

describe('getFieldErrors', () => {
  test('returns per-field errors, or an empty object', () => {
    const conflict = withResponse(409, { message: 'x', errors: { email: 'Already exists' } })
    expect(getFieldErrors(conflict)).toEqual({ email: 'Already exists' })
    expect(getFieldErrors(withResponse(500, {}))).toEqual({})
    expect(getFieldErrors('not an error')).toEqual({})
  })
})
