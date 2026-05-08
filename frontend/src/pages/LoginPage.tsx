import { useMemo, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { decodeJwtPayload, login, setToken } from '../lib/api'

export default function LoginPage() {
  const navigate = useNavigate()
  const loc = useLocation() as any
  const nextPath = loc?.state?.from ?? '/'

  const [username, setUsername] = useState('admin')
  const [password, setPassword] = useState('admin123')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const hint = useMemo(() => {
    if (username === 'admin') return 'Dev default user (Admin)'
    return 'Use your assigned credentials'
  }, [username])

  return (
    <div className="page">
      <div className="card" style={{ maxWidth: 520, marginInline: 'auto' }}>
        <h1 style={{ marginTop: 0 }}>Log in</h1>
        <p className="muted" style={{ marginTop: -6 }}>
          Connect to your site dashboard (inventory, budget, progress).
        </p>

        <form
          className="form"
          onSubmit={async (e) => {
            e.preventDefault()
            setError(null)
            setLoading(true)
            try {
              const token = await login(username, password)
              setToken(token)
              const payload = decodeJwtPayload(token)
              if (!payload?.sub) throw new Error('Invalid token returned by server')
              navigate(nextPath)
            } catch (err: any) {
              setError(err?.message ?? 'Login failed')
            } finally {
              setLoading(false)
            }
          }}
        >
          <div className="field">
            <label>Username</label>
            <input value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" />
            <div className="hint">{hint}</div>
          </div>

          <div className="field">
            <label>Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
            />
          </div>

          {error ? <div className="alert alertError">{error}</div> : null}

          <button className="btn btnPrimary" disabled={loading}>
            {loading ? 'Signing in…' : 'Sign in'}
          </button>

          <div className="muted" style={{ marginTop: 10 }}>
            API base is configured with <code>VITE_API_BASE</code>. See{' '}
            <Link to="/reports">Reports</Link> after login for CSV exports.
          </div>
        </form>
      </div>
    </div>
  )
}

