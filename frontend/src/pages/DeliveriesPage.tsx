import { useEffect, useMemo, useState } from 'react'
import { apiFetch, decodeJwtPayload, getToken } from '../lib/api'
import { projectApiPath, useProjectSlug } from '../lib/project'
import type { Delivery, DeliveryStatus, Material } from '../lib/types'

export default function DeliveriesPage() {
  const projectSlug = useProjectSlug()
  const [materials, setMaterials] = useState<Material[]>([])
  const [rows, setRows] = useState<Delivery[]>([])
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
  const [supplier, setSupplier] = useState('')
  const [status, setStatus] = useState<DeliveryStatus>('delivered')
  const [notes, setNotes] = useState('')

  async function refresh() {
    setLoading(true)
    try {
      const [m, d] = await Promise.all([
        apiFetch<Material[]>('/materials'),
        apiFetch<Delivery[]>(projectApiPath(projectSlug, '/deliveries')),
      ])
      setMaterials(m)
      setRows(d)
      setError(null)
    } catch (e: any) {
      setError(e?.message ?? 'Failed to load deliveries')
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
          <h1 style={{ margin: 0 }}>Delivered Materials</h1>
          <div className="muted">Record incoming deliveries; view history by date, supplier, and status.</div>
        </div>
        <button className="btn btnGhost" onClick={refresh}>
          Refresh
        </button>
      </div>

      {error ? <div className="alert alertError">{error}</div> : null}
      {loading ? <div className="card">Loading…</div> : null}

      <div className="card">
        <div className="cardTitle">Add delivery {canWrite ? '' : '(view only)'}</div>
        <form
          className="formGrid"
          onSubmit={async (e) => {
            e.preventDefault()
            setError(null)
            if (!canWrite) {
              setError('Only Admin / Site Engineer can add deliveries.')
              return
            }
            if (!materialId) return
            try {
              await apiFetch<Delivery>(projectApiPath(projectSlug, '/deliveries'), {
                method: 'POST',
                body: JSON.stringify({
                  material_id: materialId,
                  delivery_date: date,
                  quantity: Number(qty || 0),
                  supplier,
                  status,
                  notes,
                }),
              })
              setQty('')
              setSupplier('')
              setNotes('')
              await refresh()
            } catch (err: any) {
              setError(err?.message ?? 'Failed to create delivery')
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
          <input placeholder="Quantity" value={qty} onChange={(e) => setQty(e.target.value)} inputMode="decimal" />
          <input placeholder="Supplier" value={supplier} onChange={(e) => setSupplier(e.target.value)} />
          <select value={status} onChange={(e) => setStatus(e.target.value as DeliveryStatus)}>
            <option value="delivered">delivered</option>
            <option value="pending">pending</option>
            <option value="rejected">rejected</option>
          </select>
          <input placeholder="Notes (optional)" value={notes} onChange={(e) => setNotes(e.target.value)} />
          <button className="btn btnPrimary" disabled={!materialId || !qty.trim()}>
            Save
          </button>
        </form>
      </div>

      <div className="card" style={{ marginTop: 16 }}>
        <div className="cardTitle">Delivery history</div>
        <div className="tableWrap">
          <table className="table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Material</th>
                <th className="num">Qty</th>
                <th>Supplier</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td className="muted">{r.delivery_date}</td>
                  <td style={{ fontWeight: 600 }}>{materialName(r.material_id)}</td>
                  <td className="num">{r.quantity.toFixed(2)}</td>
                  <td className="muted">{r.supplier || '—'}</td>
                  <td>
                    <span className="pill">{r.status}</span>
                  </td>
                </tr>
              ))}
              {!rows.length ? (
                <tr>
                  <td colSpan={5} className="muted">
                    No deliveries recorded yet.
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

