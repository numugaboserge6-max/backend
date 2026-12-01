import { useEffect, useState } from 'react'
import { ForumOutlined } from '@mui/icons-material'

export default function LoginPage({ onLogin, onRegister, initialMessage = '', loading = false }) {
  const [creatingAccount, setCreatingAccount] = useState(false)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [error, setError] = useState('')

  useEffect(() => { if (initialMessage) setError(initialMessage) }, [initialMessage])

  const switchMode = () => {
    setCreatingAccount((value) => !value)
    setError('')
    setPassword('')
    setConfirmPassword('')
  }

  const submit = async (event) => {
    event.preventDefault()
    setError('')
    if (creatingAccount && !name.trim()) {
      setError('Enter your name.')
      return
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Enter a valid email address.')
      return
    }
    if (creatingAccount && password.length < 10) {
      setError('Use a password with at least 10 characters.')
      return
    }
    if (!password.trim()) {
      setError('Enter a password.')
      return
    }
    if (creatingAccount && password !== confirmPassword) {
      setError('Passwords do not match.')
      return
    }
    try {
      const result = creatingAccount
        ? await onRegister({ name: name.trim(), email: email.trim(), password, role: 'Student' })
        : await onLogin(email.trim(), password)
      if (result) setError(result)
    } catch (requestError) {
      setError(requestError.message)
    }
  }

  return <main className="login-screen">
    <section className="login-card">
      <div className="login-brand">
        <div className="login-logo"><ForumOutlined fontSize="small" /></div>
        <div><strong>Campus</strong><span>College support workspace</span></div>
      </div>

      <div className="login-card-head">
        <h2>{creatingAccount ? 'Create your account' : 'Welcome back'}</h2>
        <p className="login-subtitle">{creatingAccount ? 'Sign up as a student to start sharing feedback.' : 'Sign in to continue to your workspace.'}</p>
      </div>

      <form className="login-form" onSubmit={submit}>
        {creatingAccount && <label className="login-field">
          <span>Full name</span>
          <input name="name" type="text" placeholder="Your full name" autoComplete="name" value={name} onChange={(event) => { setName(event.target.value); setError('') }} required />
        </label>}

        <label className="login-field">
          <span>Email address</span>
          <input name="email" type="email" placeholder="you@campus.edu" autoComplete="username" value={email} autoFocus onChange={(event) => { setEmail(event.target.value); setError('') }} required />
        </label>

        <label className="login-field">
          <span>Password</span>
          <input name="password" type="password" placeholder={creatingAccount ? 'At least 10 characters' : 'Enter your password'} autoComplete={creatingAccount ? 'new-password' : 'current-password'} minLength={creatingAccount ? 10 : undefined} value={password} onChange={(event) => { setPassword(event.target.value); setError('') }} required />
        </label>

        {!creatingAccount && <div className="login-forgot-row">
          <a href="mailto:support@campus.edu?subject=Password%20reset%20request" title="Email support to request a password reset">Forgot password?</a>
        </div>}

        {creatingAccount && <label className="login-field">
          <span>Confirm password</span>
          <input name="confirmPassword" type="password" placeholder="Repeat your password" autoComplete="new-password" value={confirmPassword} onChange={(event) => { setConfirmPassword(event.target.value); setError('') }} required />
        </label>}

        {error && <div className="login-error" role="alert">{error}</div>}

        <button type="submit" className="login-button" disabled={loading}>{loading ? 'Signing in…' : creatingAccount ? 'Create account' : 'Sign in'}</button>
      </form>

      <div className="login-switch">
        {creatingAccount ? 'Already have an account?' : 'New to Campus?'}{' '}
        <button type="button" onClick={switchMode}>{creatingAccount ? 'Sign in' : 'Create an account'}</button>
      </div>
    </section>
  </main>
}
