import axios from 'axios'

// Our server always answers errors like:
//   { message: "Please fix the highlighted fields", errors: { email: "Enter a valid email" } }
export interface ApiErrorBody {
  message?: string
  errors?: Record<string, string>
}

// Turn ANY error into one sentence we can show on screen.
export function getErrorMessage(error: unknown): string {
  if (axios.isAxiosError<ApiErrorBody>(error)) {
    if (!error.response) return 'Cannot reach the server. Check your connection.'
    return error.response.data?.message ?? `Request failed (${error.response.status})`
  }
  return 'Something went wrong'
}

// Per-field errors from the server, e.g. { email: "An account with this email already exists" }.
// Forms put these under the right input (see auth/formErrors.ts).
export function getFieldErrors(error: unknown): Record<string, string> {
  if (axios.isAxiosError<ApiErrorBody>(error)) {
    return error.response?.data?.errors ?? {}
  }
  return {}
}
