import { useEffect, useState } from 'react'

// DEBOUNCE: wait until the value STOPS changing for `delay` ms, then return it.
// Typing "priya" fast → 1 search request instead of 5 ("p", "pr", "pri"...).
export function useDebouncedValue<T>(value: T, delay = 300): T {
  const [debounced, setDebounced] = useState(value)

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay)
    // Cleanup: a new key press cancels the previous timer before it fires.
    return () => clearTimeout(timer)
  }, [value, delay])

  return debounced
}
