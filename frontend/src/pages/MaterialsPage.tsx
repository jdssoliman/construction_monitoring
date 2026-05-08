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
  const [editId, setEditId] = useState<number | null>(null)
  const [editThreshold, setEditThreshold] = useState('')

  const canCreate = useMemo(() => {
    const t = getToken()
    const role = t ? (decodeJwtPayload(t)?.role as string | undefined) : undefined
    return role === 'admin'
  }, [])

  if (!canCreate) {
    return (
      <div className="page">
        <div className="card">
          <div className="cardTitle">Materials</div>
          <div className="muted">Only Admin can view and manage the materials catalog.</div>
        </div>
      </div>
    )
  }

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
          <div className="muted">
            Admin-managed material catalog (names + units). Stock quantities are tracked under Deliveries and Daily Usage.
          </div>
        </div>
        <button className="btn btnGhost" onClick={refresh}>
          Refresh
        </button>
      </div>

      {error ? <div className="alert alertError">{error}</div> : null}
      {loading ? <div className="card">Loading…</div> : null}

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
            <div className="field" style={{ marginTop: 0 }}>
              <label>Material name</label>
              <input
                placeholder="Name (e.g. Cement)"
                title="Material name"
                aria-label="Material name"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
            <div className="field" style={{ marginTop: 0 }}>
              <label>Unit of measure</label>
              <input
                placeholder="Unit (e.g. bag, kg)"
                title="Unit of measure"
                aria-label="Unit of measure"
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
              />
            </div>
            <div className="field" style={{ marginTop: 0 }}>
              <label>Low stock threshold</label>
              <input
                placeholder="Low stock threshold"
                aria-label="Low stock threshold"
                title="Low stock threshold"
                value={threshold}
                onChange={(e) => setThreshold(e.target.value)}
                inputMode="decimal"
              />
            </div>
            <button className="btn btnPrimary" disabled={!name.trim()}>
              Add
            </button>
          </form>
        </div>

      <div className="card" style={{ marginTop: 16 }}>
        <div className="cardTitle">Materials list</div>
        <div className="tableWrap">
          <table className="table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Unit</th>
                <th className="num">Low stock threshold</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {materials.map((m) => (
                <tr
                  key={m.id}
                  onClick={() => {
                    if (!canCreate) return
                    setEditId(m.id)
                    setEditThreshold(String(m.low_stock_threshold ?? 0))
                  }}
                  style={{ cursor: canCreate ? 'pointer' : undefined }}
                >
                  <td style={{ fontWeight: 600 }}>{m.name}</td>
                  <td className="muted">{m.unit}</td>
                  <td className="num">
                    {editId === m.id ? (
                      <input
                        value={editThreshold}
                        onChange={(e) => setEditThreshold(e.target.value)}
                        inputMode="decimal"
                        title="Low stock threshold"
                        aria-label="Low stock threshold"
                        onClick={(e) => e.stopPropagation()}
                      />
                    ) : (
                      m.low_stock_threshold
                    )}
                  </td>
                  <td style={{ width: 1, whiteSpace: 'nowrap' }}>
                      {editId === m.id ? (
                        <>
                          <button
                            className="btn btnPrimary"
                            onClick={async (e) => {
                              e.stopPropagation()
                              setError(null)
                              try {
                                await apiFetch<Material>(`/materials/${m.id}`, {
                                  method: 'PATCH',
                                  body: JSON.stringify({ low_stock_threshold: Number(editThreshold || 0) }),
                                })
                                setEditId(null)
                                setEditThreshold('')
                                await refresh()
                              } catch (e: any) {
                                setError(e?.message ?? 'Update failed')
                              }
                            }}
                            disabled={!editThreshold.trim()}
                            title="Save"
                          >
                            Save
                          </button>{' '}
                          <button
                            className="btn btnGhost"
                            onClick={(e) => {
                              e.stopPropagation()
                              setEditId(null)
                              setEditThreshold('')
                            }}
                            title="Cancel"
                          >
                            Cancel
                          </button>
                          <button
                            className="btn btnGhost"
                            style={{ marginLeft: 8 }}
                            onClick={async (e) => {
                              e.stopPropagation()
                              const ok = window.confirm(`Delete material "${m.name}"? This cannot be undone.`)
                              if (!ok) return
                              setError(null)
                              try {
                                await apiFetch(`/materials/${m.id}`, { method: 'DELETE' })
                                setEditId(null)
                                setEditThreshold('')
                                await refresh()
                              } catch (e: any) {
                                setError(e?.message ?? 'Delete failed')
                              }
                            }}
                            title="Delete material"
                          >
                            Delete
                          </button>
                        </>
                      ) : (
                        <button className="btn btnGhost" onClick={(e) => e.stopPropagation()} title="Click the row to edit">
                          Edit
                        </button>
                      )}
                    </td>
                </tr>
              ))}
              {!materials.length ? (
                <tr>
                  <td colSpan={4} className="muted">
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

