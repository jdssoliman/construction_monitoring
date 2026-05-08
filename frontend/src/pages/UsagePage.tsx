import { useEffect, useMemo, useState } from 'react'
import { apiFetch, decodeJwtPayload, getToken } from '../lib/api'
import { projectApiPath, useProjectSlug } from '../lib/project'
import type { Material, Usage } from '../lib/types'

export default function UsagePage() {
  const projectSlug = useProjectSlug()
  const [materials, setMaterials] = useState<Material[]>([])
  const [rows, setRows] = useState<Usage[]>([])
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  const canWrite = useMemo(() => {
    const t = getToken()
    const role = t ? (decodeJwtPayload(t)?.role as string | undefined) : undefined
    return role === 'admin' || role === 'site_engineer'
  }, [])

  const [materialId, setMaterialId] = useState<number | ''>('')
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10))
  const [qty, setQty] = useState('')
  const [notes, setNotes] = useState('')

  async function refresh() {
    setLoading(true)
    try {
      const [m, u] = await Promise.all([
        apiFetch<Material[]>('/materials'),
        apiFetch<Usage[]>(projectApiPath(projectSlug, '/usage')),
      ])
      setMaterials(m)
      setRows(u)
      setError(null)
    } catch (e: any) {
      setError(e?.message ?? 'Failed to load usage')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    refresh()
  }, [projectSlug])

  const materialName = useMemo(() => {
    const map = new Map(materials.map((m) => [m.id, m.name]))
    return (id: number) => map.get(id) ?? `#${id}`
  }, [materials])

  return (
    <div className="page">
      <div className="pageHeader">
        <div>
          <h1 style={{ margin: 0 }}>Daily Material Usage</h1>
          <div className="muted">Log on-site consumption to track remaining stock and progress.</div>
        </div>
        <button className="btn btnGhost" onClick={refresh}>
          Refresh
        </button>
      </div>

      {error ? <div className="alert alertError">{error}</div> : null}
      {loading ? <div className="card">Loading…</div> : null}

      <div className="card">
        <div className="cardTitle">Add usage {canWrite ? '' : '(view only)'}</div>
        <form
          className="formGrid"
          onSubmit={async (e) => {
            e.preventDefault()
            setError(null)
            if (!canWrite) {
              setError('Only Admin / Site Engineer can add usage.')
              return
            }
            if (!materialId) return
            try {
              await apiFetch<Usage>(projectApiPath(projectSlug, '/usage'), {
                method: 'POST',
                body: JSON.stringify({
                  material_id: materialId,
                  usage_date: date,
                  quantity_used: Number(qty || 0),
                  notes,
                }),
              })
              setQty('')
              setNotes('')
              await refresh()
            } catch (err: any) {
              setError(err?.message ?? 'Failed to create usage')
            }
          }}
        >
          <select value={materialId} onChange={(e) => setMaterialId(e.target.value ? Number(e.target.value) : '')}>
            <option value="">Material…</option>
            {materials.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name} ({m.unit})
              </option>
            ))}
          </select>
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          <input placeholder="Quantity used" value={qty} onChange={(e) => setQty(e.target.value)} inputMode="decimal" />
          <input placeholder="Notes (optional)" value={notes} onChange={(e) => setNotes(e.target.value)} />
          <button className="btn btnPrimary" disabled={!materialId || !qty.trim()}>
            Save
          </button>
        </form>
      </div>

      <div className="card" style={{ marginTop: 16 }}>
        <div className="cardTitle">Usage history</div>
        <div className="tableWrap">
          <table className="table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Material</th>
                <th className="num">Qty used</th>
                <th>Notes</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td className="muted">{r.usage_date}</td>
                  <td style={{ fontWeight: 600 }}>{materialName(r.material_id)}</td>
                  <td className="num">{r.quantity_used.toFixed(2)}</td>
                  <td className="muted">{r.notes || '—'}</td>
                </tr>
              ))}
              {!rows.length ? (
                <tr>
                  <td colSpan={4} className="muted">
                    No usage recorded yet.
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

