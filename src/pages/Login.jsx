import { useState } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../contexts/auth'

const authMessages = {
  'auth/email-already-in-use': 'That email already has an account. Sign in instead.',
  'auth/invalid-credential': 'Email or password is incorrect.',
  'auth/invalid-email': 'Enter a valid email address.',
  'auth/too-many-requests': 'Too many attempts. Wait a moment and try again.',
  'auth/weak-password': 'Use at least 6 characters for your password.',
}

function friendlyError(error) {
  return authMessages[error?.code] || 'Something went wrong. Check your details and try again.'
}

export default function Login() {
  const { user, loading, login, register } = useAuth()
  const location = useLocation()
  const [mode, setMode] = useState('login')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const destination = location.state?.from?.pathname || '/'
  const isRegister = mode === 'register'

  if (!loading && user) {
    return <Navigate to={destination} replace />
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    setError('')
    setSubmitting(true)

    try {
      if (isRegister) {
        await register({ name, email, password })
      } else {
        await login({ email, password })
      }
    } catch (err) {
      setError(friendlyError(err))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-panel animate-fade-up">
        <div className="auth-brand-side">
          <div className="auth-logo">
            <div className="auth-logo-icon">🍺</div>
            <div className="auth-logo-text">
              <div className="auth-app-name">GoalsStock</div>
              <div className="auth-app-tag">Expiry Tracker</div>
            </div>
          </div>

          <div className="auth-hero-copy">
            <p className="auth-kicker">Staff access</p>
            <h1>Keep every batch visible before it turns into waste.</h1>
            <p>
              Sign in on your laptop and your stock records stay saved in Firebase
              for the next time you open GoalsStock.
            </p>
          </div>

          <div className="auth-proof-grid" aria-label="App highlights">
            <div>
              <strong>Live</strong>
              <span>Firestore stock</span>
            </div>
            <div>
              <strong>30d</strong>
              <span>Expiry alerts</span>
            </div>
            <div>
              <strong>CSV</strong>
              <span>Fast exports</span>
            </div>
          </div>
        </div>

        <div className="auth-card">
          <div className="auth-card-head">
            <div>
              <h2 className="auth-heading">{isRegister ? 'Create account' : 'Welcome back'}</h2>
              <p className="auth-sub">
                {isRegister ? 'Set up your staff login.' : 'Sign in to manage stock.'}
              </p>
            </div>
          </div>

          {error && <div className="error-box">{error}</div>}

          <form className="auth-form" onSubmit={handleSubmit}>
            {isRegister && (
              <div className="form-field">
                <label className="form-label" htmlFor="name">Name</label>
                <input
                  id="name"
                  className="form-input"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder="Bar Staff"
                  autoComplete="name"
                  required={isRegister}
                />
              </div>
            )}

            <div className="form-field">
              <label className="form-label" htmlFor="email">Email</label>
              <input
                id="email"
                className="form-input"
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="staff@goalsstock.com"
                autoComplete="email"
                required
              />
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="password">Password</label>
              <div className="password-wrap">
                <input
                  id="password"
                  className="form-input"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="••••••••"
                  autoComplete={isRegister ? 'new-password' : 'current-password'}
                  minLength={6}
                  required
                />
                <button
                  type="button"
                  className="password-toggle"
                  onClick={() => setShowPassword((value) => !value)}
                >
                  {showPassword ? 'Hide' : 'Show'}
                </button>
              </div>
            </div>

            <button className="btn btn-amber btn-lg auth-submit" type="submit" disabled={submitting || loading}>
              {submitting
                ? <><span className="spinner spinner-sm" style={{ borderTopColor: '#000' }} /> Saving...</>
                : isRegister ? 'Create account' : 'Login'}
            </button>
          </form>
        </div>
      </section>
    </main>
  )
}
