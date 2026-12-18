// One reusable, ACCESSIBLE form field: label + input (or dropdown) + error message.
// Accessible = works for people using screen readers or only a keyboard.

import type { UseFormRegisterReturn } from 'react-hook-form'

interface FormFieldProps {
  id: string
  label: string
  type?: string
  autoComplete?: string
  error?: string
  registration: UseFormRegisterReturn // what react-hook-form's register('email') returns
  options?: readonly string[] // given → draw a <select> dropdown instead of an <input>
}

export default function FormField({ id, label, type = 'text', autoComplete, error, registration, options }: FormFieldProps) {
  const errorId = `${id}-error`

  // The same accessibility props for both <input> and <select>:
  const shared = {
    id,
    'aria-invalid': error ? true : undefined, // screen reader says "invalid entry"
    'aria-describedby': error ? errorId : undefined, // ...and then reads the error text
    ...registration, // name, onChange, onBlur, ref from react-hook-form
  }

  return (
    <div className="field">
      {/* htmlFor links the label to the input: clicking the label focuses the
          input, and screen readers read "Email" when the input is focused. */}
      <label htmlFor={id}>{label}</label>

      {options ? (
        <select {...shared}>
          <option value="">Choose…</option>
          {options.map((option) => (
            <option key={option} value={option}>{option}</option>
          ))}
        </select>
      ) : (
        <input type={type} autoComplete={autoComplete} {...shared} />
      )}

      {error && (
        <p id={errorId} className="error">
          {error}
        </p>
      )}
    </div>
  )
}
