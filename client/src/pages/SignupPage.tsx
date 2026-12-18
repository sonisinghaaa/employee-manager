import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { Link, Navigate, useLocation } from 'react-router-dom'
import { applyServerErrors } from '../auth/formErrors'
import { signupSchema, type SignupValues } from '../auth/schemas'
import { useAuth } from '../auth/useAuth'
import Brand from '../components/Brand'
import FormField from '../components/FormField'

export default function SignupPage() {
  const { signup, status } = useAuth()
  const location = useLocation()
  const from = (location.state as { from?: string } | null)?.from ?? '/employees'

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<SignupValues>({
    resolver: zodResolver(signupSchema),
    mode: 'onTouched',
    defaultValues: { name: '', email: '', password: '', confirmPassword: '' },
  })

  if (status === 'authenticated') {
    return <Navigate to={from} replace />
  }

  async function onSubmit({ name, email, password }: SignupValues) {
    try {
      // confirmPassword is only for the form. The server doesn't need it.
      await signup({ name, email, password })
    } catch (error) {
      // e.g. 409 → "An account with this email already exists" under the email field
      applyServerErrors(error, setError, ['name', 'email', 'password'])
    }
  }

  return (
    <main className="auth-page">
      <div className="auth-card">
        <Brand />
        <h1>Create an account</h1>
        <p className="subtitle muted">It takes less than a minute.</p>

        <form onSubmit={handleSubmit(onSubmit)} noValidate>
          <FormField id="name" label="Name" autoComplete="name"
            error={errors.name?.message} registration={register('name')} />
          <FormField id="email" label="Email" type="email" autoComplete="email"
            error={errors.email?.message} registration={register('email')} />
          <FormField id="password" label="Password" type="password" autoComplete="new-password"
            error={errors.password?.message} registration={register('password')} />
          <FormField id="confirmPassword" label="Confirm password" type="password" autoComplete="new-password"
            error={errors.confirmPassword?.message} registration={register('confirmPassword')} />

          <p className="muted hint">At least 8 characters, with upper and lower case, a number and a symbol.</p>

          {errors.root?.server && (
            <p className="error" role="alert">
              {errors.root.server.message}
            </p>
          )}

          <button type="submit" disabled={isSubmitting}>
            {isSubmitting ? 'Creating account…' : 'Create account'}
          </button>
        </form>

        <p className="auth-footer muted">
          Already have an account? <Link to="/login" state={location.state}>Log in</Link>
        </p>
      </div>
    </main>
  )
}
