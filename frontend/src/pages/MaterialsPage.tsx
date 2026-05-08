import { useEffect, useMemo, useState } from 'react'
import { apiFetch, decodeJwtPayload, getToken } from '../lib/api'
import type { Material } from '../lib/types'

export default function MaterialsPage() {
  const [materials, setMaterials] = useState<Material[]>([])
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [name, setName] = useState('')
  const [unit, setUnit] = useState('unit')
  const [threshold, setThreshold] = useState('0')

  const canCreate = useMemo(() => {
    const t = getToken()
    const role = t ? (decodeJwtPayload(t)?.role as string | undefined) : undefined
    return role === 'admin'
  }, [])

  async function refresh() {
    setLoading(true)
    try {
      const data = await apiFetch<Material[]>('/materials')
      setMaterials(data)
      setError(null)
    } catch (e: any) {
      setError(e?.message ?? 'Failed to load materials')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    refresh()
  }, [])

  return (
    <div className="page">
      <div className="pageHeader">
        <div>
          <h1 style={{ margin: 0 }}>Materials</h1>
          <div className="muted">Master list of material types (cement, steel, sand, pipes, etc.).</div>
        </div>
        <button className="btn btnGhost" onClick={refresh}>
          Refresh
        </button>
      </div>

      {error ? <div className="alert alertError">{error}</div> : null}
      {loading ? <div className="card">Loading…</div> : null}

      {canCreate ? (
        <div className="card">
          <div className="cardTitle">Add material (Admin)</div>
          <form
            className="formRow"
            onSubmit={async (e) => {
              e.preventDefault()
              try {
                await apiFetch<Material>('/materials', {
                  method: 'POST',
                  body: JSON.stringify({
                    name,
                    unit,
                    low_stock_threshold: Number(threshold || 0),
                  }),
                })
                setName('')
                setUnit('unit')
                setThreshold('0')
                await refresh()
              } catch (err: any) {
                setError(err?.message ?? 'Create failed')
              }
            }}
          >
            <input placeholder="Name (e.g. Cement)" value={name} onChange={(e) => setName(e.target.value)} />
            <input placeholder="Unit (e.g. bag, kg)" value={unit} onChange={(e) => setUnit(e.target.value)} />
            <input
              placeholder="Low stock threshold"
              value={threshold}
              onChange={(e) => setThreshold(e.target.value)}
              inputMode="decimal"
            />
            <button className="btn btnPrimary" disabled={!name.trim()}>
              Add
            </button>
          </form>
        </div>
      ) : (
        <div className="card">
          <div className="muted">Only Admin can add/edit materials.</div>
        </div>
      )}

      <div className="card" style={{ marginTop: 16 }}>
        <div className="cardTitle">Materials list</div>
        <div className="tableWrap">
          <table className="table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Unit</th>
                <th className="num">Low stock</th>
              </tr>
            </thead>
            <tbody>
              {materials.map((m) => (
                <tr key={m.id}>
                  <td style={{ fontWeight: 600 }}>{m.name}</td>
                  <td className="muted">{m.unit}</td>
                  <td className="num">{m.low_stock_threshold}</td>
                </tr>
              ))}
              {!materials.length ? (
                <tr>
                  <td colSpan={3} className="muted">
                    No materials yet. Add “Cement”, “Steel”, “Sand”, “Pipes”… then start planning and deliveries.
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

