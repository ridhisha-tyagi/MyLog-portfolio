import { useEffect, useRef, useState } from 'react'
import { authRequest } from './api'

const screens = {
  '/sign-in': { title: 'Sign in to MyLog', action: 'sign-in', button: 'Sign in', email: true, password: true },
  '/sign-up': { title: 'Create your account', action: 'sign-up', button: 'Create account', email: true, password: true },
  '/verify-email': { title: 'Verify your email', action: 'verify-email', button: 'Verify email', token: true, password: true },
  '/resend-verification': { title: 'Request a verification email', action: 'resend-verification', button: 'Send verification email', email: true },
  '/forgot-password': { title: 'Reset your password', action: 'forgot-password', button: 'Send reset link', email: true },
  '/reset-password': { title: 'Choose a new password', action: 'reset-password', button: 'Save new password', token: true, password: true },
}

export function isEmailAccessPath(path) {
  return Object.hasOwn(screens, path)
}

const successMessages = {
  'sign-up': 'Check your inbox for a verification link if this address is eligible to enroll.',
  'verify-email': 'Email verified. Sign in to open your workspace.',
  'resend-verification': 'If the address can be verified, you’ll receive a new link.',
  'forgot-password': 'If the address has an account, you’ll receive a reset link.',
  'reset-password': 'Password updated. Sign in with your new password.',
}

export default function EmailAccess({ path, token, notice, onSignedIn }) {
  const screen = screens[path] || screens['/sign-in']
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const heading = useRef(null)
  useEffect(() => { heading.current?.focus() }, [])
  const newPassword = screen.action === 'sign-up' || screen.action === 'reset-password'
  const missingToken = screen.token && !token

  async function submit(event) {
    event.preventDefault()
    if (pending || missingToken) return
    const form = event.currentTarget
    const fields = new FormData(form)
    const password = fields.get('password')
    if (newPassword && password !== fields.get('confirmPassword')) {
      setError('The passwords must match.')
      return
    }

    setError('')
    setPending(true)
    try {
      const result = await authRequest(screen.action, {
        ...(screen.email ? { email: String(fields.get('email')).trim() } : {}),
        ...(screen.password ? { password } : {}),
        ...(screen.token ? { token } : {}),
      })
      form.reset()
      if (screen.action === 'sign-in') onSignedIn(result)
      else {
        if (screen.token) window.history.replaceState(null, '', path)
        setSuccess(successMessages[screen.action])
      }
    } catch (requestError) {
      if (requestError.code === 'EMAIL_UNVERIFIED') setError('Verify your email before signing in. You can request a fresh verification link below.')
      else if (requestError.code === 'TOKEN_EXPIRED' || requestError.code === 'TOKEN_INVALID') setError('This link is expired or invalid. Request a new link below.')
      else setError(requestError.status ? requestError.message : 'Email access is unavailable right now. Try again in a moment.')
    } finally {
      setPending(false)
    }
  }

  return (
    <main className="email-access">
      <section className="prototype-panel email-access-card" aria-labelledby="access-title">
        <span className="spec-tag">MYLOG</span>
        <h1 ref={heading} tabIndex={-1} id="access-title">{screen.title}</h1>
        {notice && !success && <p role="status">{notice}</p>}
        {success ? <p role="status">{success}</p> : (
          <form className="prototype-form" onSubmit={submit}>
            {screen.email && <label>Email<input name="email" type="email" autoComplete="email" readOnly={pending} required /></label>}
            {screen.password && <label>{screen.action === 'verify-email' ? 'Password you chose at sign-up' : 'Password'}<input name="password" type="password" autoComplete={newPassword ? 'new-password' : 'current-password'} minLength={12} maxLength={256} readOnly={pending} required /></label>}
            {newPassword && <label>Confirm password<input name="confirmPassword" type="password" autoComplete="new-password" minLength={12} maxLength={256} readOnly={pending} required /></label>}
            {missingToken && <p role="alert">Open the link from your email or request a fresh one below.</p>}
            {error && <p role="alert">{error}</p>}
            <button type="submit" className="btn btn-primary" disabled={pending || missingToken}>{pending ? 'Please wait…' : screen.button}</button>
          </form>
        )}
        <nav className="email-access-links" aria-label="Email access options">
          {path !== '/sign-in' && <a href="/sign-in">Sign in</a>}
          {path === '/sign-in' && <a href="/sign-up">Create an account</a>}
          {path !== '/forgot-password' && <a href="/forgot-password">Forgot password?</a>}
          {path !== '/resend-verification' && <a href="/resend-verification">Resend verification</a>}
        </nav>
      </section>
    </main>
  )
}
