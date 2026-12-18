import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { Link, Navigate, useLocation } from 'react-router-dom'
import { applyServerErrors } from '../auth/formErrors'
import { loginSchema, type LoginValues } from '../auth/schemas'
import { useAuth } from '../auth/useAuth'
import Brand from '../components/Brand'
import FormField from '../components/FormField'

// What <ProtectedRoute> passes us through navigation state:
//   from → where to go after login (the page originally requested)
interface LoginState {
  from?: string
}

export default function LoginPage() {
  // sessionExpired comes from the auth state, not from the URL: it is true only
  // when the session died on its own (not when you clicked "Log out").
  const { login, status, sessionExpired } = useAuth()
  const location = useLocation()
  const state = (location.state ?? {}) as LoginState
  const from = state.from ?? '/employees'

  // react-hook-form does the boring parts: values, touched fields, errors, submitting.
  const {
    register, // connects an input to the form
    handleSubmit, // validates first, then calls our onSubmit only if valid
    setError, // lets us add errors ourselves (from the server)
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema), // the rules come from our zod schema
    mode: 'onTouched', // first check when you LEAVE a field (blur), then on every key press
    defaultValues: { email: '', password: '' },
  })

  // Logged in (just now, or already)? Go to the page they originally asked for.
  // `replace` = the login page is removed from history, so "Back" doesn't return here.
  if (status === 'authenticated') {
    return <Navigate to={from} replace />
  }

  async function onSubmit(values: LoginValues) {
    try {
      await login(values.email, values.password)
      // No navigate() needed: status becomes 'authenticated' → the <Navigate> above runs.
    } catch (error) {
      applyServerErrors(error, setError, ['email', 'password'])
    }
  }

  return (
    <main className="auth-page">
      <div className="auth-card">
        <Brand />
        <h1>Log in</h1>
        <p className="subtitle muted">Welcome back! Enter your details to continue.</p>

        {sessionExpired && (
          <p className="warning" role="status">
            Your session expired. Please log in again.
          </p>
        )}

        {/* noValidate: turn off the browser's own popups so OUR messages are shown */}
        <form onSubmit={handleSubmit(onSubmit)} noValidate>
          <FormField
            id="email"
            label="Email"
            type="email"
            autoComplete="email"
            error={errors.email?.message}
            registration={register('email')}
          />
          <FormField
            id="password"
            label="Password"
            type="password"
            autoComplete="current-password"
            error={errors.password?.message}
            registration={register('password')}
          />

          {errors.root?.server && (
            <p className="error" role="alert">
              {errors.root.server.message}
            </p>
          )}

          <button type="submit" disabled={isSubmitting}>
            {isSubmitting ? 'Logging in…' : 'Log in'}
          </button>
        </form>

        <p className="auth-footer muted">
          New here? <Link to="/signup" state={state}>Create an account</Link>
        </p>

        <div className="demo-box">
          <p><strong>Demo accounts</strong></p>
          <p>Admin: admin@example.com / Admin@123</p>
          <p>User: user@example.com / User@123</p>
        </div>
      </div>
    </main>
  )
}
