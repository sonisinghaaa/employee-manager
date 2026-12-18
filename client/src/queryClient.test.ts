// UNIT tests of a decision: which failed requests are worth retrying?

import { AxiosError, AxiosHeaders } from 'axios'
import { describe, expect, test } from 'vitest'
import { createQueryClient } from './queryClient'

// Builds an axios error with a given HTTP status (or none = network failure).
function httpError(status?: number) {
  const config = { headers: new AxiosHeaders() }
  const response = status
    ? { status, statusText: '', headers: {}, config, data: {} }
    : undefined
  return new AxiosError('failed', undefined, config, undefined, response)
}

const retry = createQueryClient().getDefaultOptions().queries!.retry as (count: number, error: unknown) => boolean

describe('retry policy', () => {
  test('never retries 4xx: asking again gives the same answer', () => {
    expect(retry(0, httpError(400))).toBe(false)
    expect(retry(0, httpError(403))).toBe(false)
    expect(retry(0, httpError(404))).toBe(false)
  })

  test('retries server crashes and network failures, at most twice', () => {
    expect(retry(0, httpError(500))).toBe(true)
    expect(retry(1, httpError(503))).toBe(true)
    expect(retry(2, httpError(500))).toBe(false) // 2 retries already: give up
    expect(retry(0, httpError())).toBe(true) // no response at all (offline, server down)
  })
})
