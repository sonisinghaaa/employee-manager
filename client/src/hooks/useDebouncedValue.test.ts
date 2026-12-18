// A UNIT test of a hook, using FAKE TIMERS: we control the clock instead of really waiting.

import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { useDebouncedValue } from './useDebouncedValue'

beforeEach(() => vi.useFakeTimers()) // setTimeout now waits for US to move time forward
afterEach(() => vi.useRealTimers())

test('only updates after the value stops changing for the delay', () => {
  // renderHook runs a hook inside a tiny test component. `rerender` = give it new props.
  const { result, rerender } = renderHook(({ value }) => useDebouncedValue(value, 300), {
    initialProps: { value: 'p' },
  })
  expect(result.current).toBe('p')

  rerender({ value: 'pa' })
  act(() => vi.advanceTimersByTime(200)) // 200ms later: still typing…
  rerender({ value: 'pat' }) // a new key press RESTARTS the 300ms timer
  act(() => vi.advanceTimersByTime(200))
  expect(result.current).toBe('p') // not updated yet: 'pa' was never "settled"

  act(() => vi.advanceTimersByTime(100)) // 300ms since the last key press
  expect(result.current).toBe('pat') // ✅ jumped straight to the final value
})
