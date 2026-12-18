import type { FieldValues, Path, UseFormSetError } from 'react-hook-form'
import { getErrorMessage, getFieldErrors } from '../api/errors'

// Puts the SERVER's errors into the form:
//  - per-field errors go under the right input, e.g. "An account with this email already exists"
//  - the overall message goes in the box above the button ("root.server")
export function applyServerErrors<T extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<T>,
  fields: readonly Path<T>[],
): void {
  const fieldErrors = getFieldErrors(error)
  let first = true
  for (const field of fields) {
    const message = fieldErrors[field]
    if (message) {
      // shouldFocus: move the keyboard cursor to the first broken field
      setError(field, { type: 'server', message }, { shouldFocus: first })
      first = false
    }
  }
  setError('root.server', { type: 'server', message: getErrorMessage(error) })
}
