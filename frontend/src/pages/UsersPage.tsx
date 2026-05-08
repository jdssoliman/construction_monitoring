import { useEffect, useMemo, useState } from 'react'
import { apiFetch, decodeJwtPayload, getToken } from '../lib/api'
import type { Project, Role, User } from '../lib/types'

export default function UsersPage() {
  const token = getToken()
  const isAdmin = useMemo(() => {
    const role = token ? (decodeJwtPayload(token)?.role as string | undefined) : undefined
    return role === 'admin'
  }, [token])

  const [users, setUsers] = useState<User[]>([])
  const [projects, setProjects] = useState<Project[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [editProjectsForUserId, setEditProjectsForUserId] = useState<number | null>(null)
  const [editProjectSlugs, setEditProjectSlugs] = useState<string[]>([])

  const [username, setUsername] = useState('')
  const [fullName, setFullName] = useState('')
  const [password, setPassword] = useState('')
  const [role, setRole] = useState<Role>('management')
  const [projectSlugs, setProjectSlugs] = useState<string[]>([])

  const [setPwForUserId, setSetPwForUserId] = useState<number | null>(null)
  const [setPwValue, setSetPwValue] = useState('')
  const [showSetPw, setShowSetPw] = useState(false)

  async function refresh() {
    setLoading(true)
    try {
      const [u, p] = await Promise.all([apiFetch<User[]>('/users'), apiFetch<Project[]>('/projects')])
      setUsers(u)
      setProjects(p)
      setError(null)
    } catch (e: any) {
      setError(e?.message ?? 'Failed to load users')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    refresh()
  }, [])

  function displayProjects(u: User): string {
    const slugs = u.project_slugs ?? []
    if (u.role === 'admin') return 'All'
    if (!slugs.length) return '—'
    if (slugs.length <= 2) return slugs.join(', ')
    return `${slugs.length} projects`
  }

  if (!isAdmin) {
    return (
      <div className="page">
        <div className="card">
          <div className="cardTitle">Users</div>
          <div className="muted">Only Admin can manage users.</div>
        </div>
      </div>
    )
  }

  return (
    <div className="page">
      <div className="pageHeader">
        <div>
          <h1 style={{ margin: 0 }}>Users</h1>
          <div className="muted">Create users for Site Engineers and Management (Admin only).</div>
        </div>
        <button className="btn btnGhost" onClick={refresh}>
          Refresh
        </button>
      </div>

      {error ? <div className="alert alertError">{error}</div> : null}
      {loading ? <div className="card">Loading…</div> : null}

      <div className="card">
        <div className="cardTitle">Create user</div>
        <form
          className="formGrid"
          style={{ gridTemplateColumns: '1fr 1fr 220px 1fr 1fr auto' }}
          onSubmit={async (e) => {
            e.preventDefault()
            setError(null)
            try {
              const created = await apiFetch<User>('/users', {
                method: 'POST',
                body: JSON.stringify({
                  username: username.trim(),
                  full_name: fullName.trim(),
                  password,
                  role,
                }),
              })

              if (created.role !== 'admin') {
                await apiFetch(`/users/${created.id}/projects`, {
                  method: 'PUT',
                  body: JSON.stringify({ project_slugs: projectSlugs }),
                })
              }
              setUsername('')
              setFullName('')
              setPassword('')
              setRole('management')
              setProjectSlugs([])
              await refresh()
            } catch (e: any) {
              setError(e?.message ?? 'Failed to create user')
            }
          }}
        >
          <div className="field" style={{ marginTop: 0 }}>
            <label>Username</label>
            <input
              placeholder="Username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              title="Username"
              aria-label="Username"
            />
          </div>
          <div className="field" style={{ marginTop: 0 }}>
            <label>Full name</label>
            <input
              placeholder="Full name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              title="Full name"
              aria-label="Full name"
            />
          </div>
          <div className="field" style={{ marginTop: 0 }}>
            <label>Role</label>
            <select value={role} onChange={(e) => setRole(e.target.value as Role)} title="Role" aria-label="Role">
              <option value="management">management</option>
              <option value="site_engineer">site_engineer</option>
              <option value="admin">admin</option>
            </select>
          </div>
          <div className="field" style={{ marginTop: 0 }}>
            <label>Password</label>
            <input
              placeholder="Password (min 6 chars)"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              title="Password (min 6 chars)"
              aria-label="Password (min 6 chars)"
            />
          </div>
          <div className="field" style={{ marginTop: 0 }}>
            <label>Assigned projects</label>
            <select
              multiple
              value={projectSlugs}
              onChange={(e) => setProjectSlugs(Array.from(e.target.selectedOptions).map((o) => o.value))}
              disabled={role === 'admin'}
              title={role === 'admin' ? 'Admins can access all projects' : 'Hold Cmd/Ctrl to select multiple'}
              aria-label="Assigned projects"
            >
              {projects.map((p) => (
                <option key={p.slug} value={p.slug}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
          <button className="btn btnPrimary" disabled={!username.trim() || password.length < 6}>
            Create
          </button>
        </form>
        <div className="hint" style={{ marginTop: 10 }}>
          For non-admin users, select which projects they can access. Admins can access all projects.
        </div>
      </div>

      <div className="card" style={{ marginTop: 16 }}>
        <div className="cardTitle">User list</div>
        <div className="tableWrap">
          <table className="table">
            <thead>
              <tr>
                <th>Username</th>
                <th>Full name</th>
                <th>Role</th>
                <th>Projects</th>
                <th>Status</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {users.flatMap((u) => {
                const rows: React.ReactNode[] = []
                rows.push(
                  <tr key={u.id}>
                    <td style={{ fontWeight: 700 }}>{u.username}</td>
                    <td className="muted">{u.full_name || '—'}</td>
                    <td>
                      <span className="pill">{u.role}</span>
                    </td>
                    <td className="muted">
                      {displayProjects(u)}
                      {u.role !== 'admin' ? (
                        <button
                          className="btn btnGhost"
                          style={{ marginLeft: 8 }}
                          onClick={() => {
                            setEditProjectsForUserId(u.id)
                            setEditProjectSlugs(u.project_slugs ?? [])
                          }}
                        >
                          Edit
                        </button>
                      ) : null}
                    </td>
                    <td className="muted">{u.is_active ? 'active' : 'disabled'}</td>
                    <td style={{ width: 1, whiteSpace: 'nowrap' }}>
                    <button
                      className="btn btnGhost"
                      onClick={async () => {
                        setError(null)
                        try {
                          await apiFetch<User>(`/users/${u.id}`, {
                            method: 'PATCH',
                            body: JSON.stringify({ is_active: !u.is_active }),
                          })
                          await refresh()
                        } catch (e: any) {
                          setError(e?.message ?? 'Failed to update user')
                        }
                      }}
                    >
                      {u.is_active ? 'Disable' : 'Enable'}
                    </button>
                    <button
                      className="btn btnGhost"
                      style={{ marginLeft: 8 }}
                      onClick={async () => {
                        const ok = window.confirm(`Delete user "${u.username}"? This cannot be undone.`)
                        if (!ok) return
                        setError(null)
                        try {
                          await apiFetch(`/users/${u.id}`, { method: 'DELETE' })
                          await refresh()
                        } catch (e: any) {
                          setError(e?.message ?? 'Failed to delete user')
                        }
                      }}
                      disabled={u.id === 0}
                    >
                      Delete
                    </button>
                    <button
                      className="btn btnGhost"
                      style={{ marginLeft: 8 }}
                      type="button"
                      onClick={() => {
                        setSetPwForUserId(u.id)
                        setSetPwValue('')
                        setShowSetPw(false)
                      }}
                      title="Set a new password"
                    >
                      Set password
                    </button>
                  </td>
                  </tr>,
                )

                if (setPwForUserId === u.id) {
                  rows.push(
                    <tr key={`${u.id}-setpw`}>
                      <td colSpan={6}>
                        <div className="card" style={{ background: 'rgba(255,255,255,0.03)', margin: 0 }}>
                          <div className="cardTitle" style={{ marginBottom: 8 }}>
                            Set password for {u.username}
                          </div>
                          <div className="formRow" style={{ gridTemplateColumns: '1fr auto auto' }}>
                            <input
                              type={showSetPw ? 'text' : 'password'}
                              value={setPwValue}
                              onChange={(e) => setSetPwValue(e.target.value)}
                              placeholder="New password (min 6 chars)"
                              title="New password (min 6 chars)"
                              aria-label="New password (min 6 chars)"
                            />
                            <button
                              className="btn btnGhost"
                              type="button"
                              onClick={() => setShowSetPw((v) => !v)}
                              title={showSetPw ? 'Hide password' : 'Show password'}
                            >
                              {showSetPw ? 'Hide' : 'Show'}
                            </button>
                            <button
                              className="btn btnPrimary"
                              type="button"
                              onClick={async () => {
                                setError(null)
                                try {
                                  await apiFetch<User>(`/users/${u.id}`, {
                                    method: 'PATCH',
                                    body: JSON.stringify({ password: setPwValue }),
                                  })
                                  setSetPwForUserId(null)
                                  setSetPwValue('')
                                  setShowSetPw(false)
                                } catch (e: any) {
                                  setError(e?.message ?? 'Failed to set password')
                                }
                              }}
                              disabled={setPwValue.length < 6}
                              title="Save new password"
                            >
                              Save
                            </button>
                          </div>
                          <div className="hint" style={{ marginTop: 8 }}>
                            Passwords are not stored in plaintext. Admin can only set a new password.
                          </div>
                        </div>
                      </td>
                    </tr>,
                  )
                }

                if (editProjectsForUserId === u.id && u.role !== 'admin') {
                  rows.push(
                    <tr key={`${u.id}-edit`}>
                      <td colSpan={6}>
                        <div className="card" style={{ background: 'rgba(255,255,255,0.03)', margin: 0 }}>
                          <div className="cardTitle" style={{ marginBottom: 8 }}>
                            Edit project access
                          </div>
                          <div className="formRow" style={{ gridTemplateColumns: '1fr auto auto' }}>
                            <select
                              multiple
                              value={editProjectSlugs}
                              onChange={(e) =>
                                setEditProjectSlugs(Array.from(e.target.selectedOptions).map((o) => o.value))
                              }
                              title="Hold Cmd/Ctrl to select multiple"
                              aria-label="Edit assigned projects"
                            >
                              {projects.map((p) => (
                                <option key={p.slug} value={p.slug}>
                                  {p.name}
                                </option>
                              ))}
                            </select>
                            <button
                              className="btn btnPrimary"
                              type="button"
                              onClick={async () => {
                                setError(null)
                                try {
                                  await apiFetch(`/users/${u.id}/projects`, {
                                    method: 'PUT',
                                    body: JSON.stringify({ project_slugs: editProjectSlugs }),
                                  })
                                  await refresh()
                                  setEditProjectsForUserId(null)
                                  setEditProjectSlugs([])
                                } catch (e: any) {
                                  setError(e?.message ?? 'Failed to update project access')
                                }
                              }}
                              disabled={!editProjectSlugs.length}
                            >
                              Save
                            </button>
                            <button
                              className="btn btnGhost"
                              type="button"
                              onClick={() => {
                                setEditProjectsForUserId(null)
                                setEditProjectSlugs([])
                              }}
                            >
                              Cancel
                            </button>
                          </div>
                          <div className="hint" style={{ marginTop: 8 }}>
                            Non-admin users must have at least one project.
                          </div>
                        </div>
                      </td>
                    </tr>,
                  )
                }

                return rows
              })}
              {!users.length ? (
                <tr>
                  <td colSpan={6} className="muted">
                    No users.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}

