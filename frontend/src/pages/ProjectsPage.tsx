import { useEffect, useMemo, useState } from 'react'
import { apiFetch, decodeJwtPayload, getToken } from '../lib/api'
import type { Project } from '../lib/types'

type VoDraft = { name: string; cost: string }

export default function ProjectsPage() {
  const token = getToken()
  const isAdmin = useMemo(() => {
    const role = token ? (decodeJwtPayload(token)?.role as string | undefined) : undefined
    return role === 'admin'
  }, [token])

  const [projects, setProjects] = useState<Project[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [name, setName] = useState('')
  const [location, setLocation] = useState('')
  const [original, setOriginal] = useState('')
  const [startDate, setStartDate] = useState('')
  const [targetEndDate, setTargetEndDate] = useState('')

  const [voProjectSlug, setVoProjectSlug] = useState<string>('default')
  const [voName, setVoName] = useState('')
  const [voCost, setVoCost] = useState('')
  const [voRows, setVoRows] = useState<Array<{ id?: number; name: string; cost: number }>>([])
  const [selectedProjectSlug, setSelectedProjectSlug] = useState<string | null>(null)

  async function refresh() {
    setLoading(true)
    try {
      const data = await apiFetch<Project[]>('/projects')
      setProjects(data)
      setError(null)
    } catch (e: any) {
      setError(e?.message ?? 'Failed to load projects')
    } finally {
      setLoading(false)
    }
  }

  async function refreshVariationOrders(projectSlug: string) {
    try {
      const rows = await apiFetch<Array<{ id?: number; name: string; cost: number }>>(
        `/projects/${encodeURIComponent(projectSlug)}/variation-orders`,
      )
      setVoRows(rows)
    } catch {
      setVoRows([])
    }
  }

  useEffect(() => {
    refresh()
  }, [])

  useEffect(() => {
    if (!projects.length) return
    const exists = projects.some((p) => p.slug === voProjectSlug)
    const nextSlug = exists ? voProjectSlug : projects[0].slug
    setVoProjectSlug(nextSlug)
    refreshVariationOrders(nextSlug)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projects])

  if (!isAdmin) {
    return (
      <div className="page">
        <div className="card">
          <div className="cardTitle">Projects</div>
          <div className="muted">Only Admin can create or edit projects.</div>
        </div>
      </div>
    )
  }

  return (
    <div className="page">
      <div className="pageHeader">
        <div>
          <h1 style={{ margin: 0 }}>Projects</h1>
          <div className="muted">Create projects and register variation orders (Admin only).</div>
        </div>
        <button className="btn btnGhost" onClick={refresh}>
          Refresh
        </button>
      </div>

      {error ? <div className="alert alertError">{error}</div> : null}
      {loading ? <div className="card">Loading…</div> : null}

      <div className="card">
        <div className="cardTitle">Create project</div>
        <form
          className="form"
          onSubmit={async (e) => {
            e.preventDefault()
            setError(null)
            try {
              const payload = {
                name: name.trim(),
                location: location.trim(),
                original_total_contract_price: Number(original || 0),
                start_date: startDate || null,
                target_end_date: targetEndDate || null,
              }
              await apiFetch<Project>('/projects', { method: 'POST', body: JSON.stringify(payload) })
              setName('')
              setLocation('')
              setOriginal('')
              setStartDate('')
              setTargetEndDate('')
              await refresh()
            } catch (err: any) {
              setError(err?.message ?? 'Failed to create project')
            }
          }}
        >
          <div className="grid3">
            <div className="field">
              <label>Name of project</label>
              <input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Tower A Fitout" />
            </div>
            <div className="field">
              <label>Location</label>
              <input value={location} onChange={(e) => setLocation(e.target.value)} placeholder="e.g. Dubai, UAE" />
            </div>
          </div>

          <div className="grid3" style={{ marginTop: 10 }}>
            <div className="field">
              <label>Original total contract price</label>
              <input value={original} onChange={(e) => setOriginal(e.target.value)} inputMode="decimal" placeholder="0" />
            </div>
            <div className="field">
              <label>Start date</label>
              <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
            </div>
            <div className="field">
              <label>Target end date</label>
              <input type="date" value={targetEndDate} onChange={(e) => setTargetEndDate(e.target.value)} />
            </div>
          </div>

          <button className="btn btnPrimary" style={{ marginTop: 12 }} disabled={!name.trim()}>
            Create project
          </button>
        </form>
      </div>

      <div className="card" style={{ marginTop: 16 }}>
        <div className="cardTitle">Variation orders</div>
        <div className="muted" style={{ marginTop: -6, marginBottom: 10 }}>
          Select a project, then add variation orders under it.
        </div>

        <div className="formRow" style={{ gridTemplateColumns: '240px 1fr 200px auto', marginBottom: 12 }}>
          <select
            value={voProjectSlug}
            onChange={(e) => {
              const next = e.target.value
              setVoProjectSlug(next)
              setSelectedProjectSlug(next)
              refreshVariationOrders(next)
            }}
          >
            {projects.map((p) => (
              <option key={p.slug} value={p.slug}>
                {p.name} ({p.slug})
              </option>
            ))}
          </select>
          <input placeholder="Variation order name" value={voName} onChange={(e) => setVoName(e.target.value)} />
          <input placeholder="Cost" value={voCost} onChange={(e) => setVoCost(e.target.value)} inputMode="decimal" />
          <button
            className="btn btnPrimary"
            type="button"
            disabled={!voName.trim() || !projects.length}
            onClick={async () => {
              setError(null)
              try {
                await apiFetch(`/projects/${encodeURIComponent(voProjectSlug)}/variation-orders`, {
                  method: 'POST',
                  body: JSON.stringify({ name: voName.trim(), cost: Number(voCost || 0) }),
                })
                setVoName('')
                setVoCost('')
                await refresh()
                await refreshVariationOrders(voProjectSlug)
              } catch (e: any) {
                setError(e?.message ?? 'Failed to add variation order')
              }
            }}
          >
            Add VO
          </button>
        </div>

        <div className="tableWrap">
          <table className="table">
            <thead>
              <tr>
                <th>Variation order</th>
                <th className="num">Cost</th>
              </tr>
            </thead>
            <tbody>
              {voRows.map((r, idx) => (
                <tr key={r.id ?? idx}>
                  <td style={{ fontWeight: 600 }}>{r.name}</td>
                  <td className="num">{Number(r.cost ?? 0).toFixed(2)}</td>
                </tr>
              ))}
              {!voRows.length ? (
                <tr>
                  <td colSpan={2} className="muted">
                    No variation orders for this project yet.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </div>

      <div className="card" style={{ marginTop: 16 }}>
        <div className="cardTitle">Existing projects</div>
        <div className="tableWrap">
          <table className="table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Location</th>
                <th className="num">Original</th>
                <th className="num">VO Total Cost</th>
                <th className="num"># VO</th>
                <th className="num">Total contract</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {projects.map((p) => (
                <tr
                  key={p.slug}
                  onClick={() => {
                    setSelectedProjectSlug(p.slug)
                    setVoProjectSlug(p.slug)
                    refreshVariationOrders(p.slug)
                  }}
                  style={{
                    cursor: 'pointer',
                    background:
                      selectedProjectSlug === p.slug ? 'rgba(124, 92, 255, 0.14)' : undefined,
                  }}
                >
                  <td style={{ fontWeight: 600 }}>{p.name}</td>
                  <td className="muted">{p.location || '—'}</td>
                  <td className="num">{(p.original_total_contract_price ?? 0).toFixed(2)}</td>
                  <td className="num">
                    {(p.variation_orders ?? []).reduce((sum, vo) => sum + Number(vo.cost ?? 0), 0).toFixed(2)}
                  </td>
                  <td className="num">{p.variation_orders?.length ?? 0}</td>
                  <td className="num">
                    {(
                      Number(p.original_total_contract_price ?? 0) +
                      (p.variation_orders ?? []).reduce((sum, vo) => sum + Number(vo.cost ?? 0), 0)
                    ).toFixed(2)}
                  </td>
                  <td onClick={(e) => e.stopPropagation()} style={{ width: 1, whiteSpace: 'nowrap' }}>
                    <button
                      className="btn btnGhost"
                      onClick={async () => {
                        const ok = window.confirm(`Delete project "${p.name}"? This cannot be undone.`)
                        if (!ok) return
                        setError(null)
                        try {
                          await apiFetch(`/projects/${encodeURIComponent(p.slug)}`, { method: 'DELETE' })
                          if (selectedProjectSlug === p.slug) setSelectedProjectSlug(null)
                          await refresh()
                        } catch (e: any) {
                          setError(e?.message ?? 'Failed to delete project')
                        }
                      }}
                      disabled={p.slug === 'default'}
                      title={p.slug === 'default' ? 'Default project cannot be deleted' : 'Delete project'}
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
              {!projects.length ? (
                <tr>
                  <td colSpan={7} className="muted">
                    No projects yet.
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

