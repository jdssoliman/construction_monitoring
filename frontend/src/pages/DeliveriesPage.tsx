import { Fragment, useEffect, useMemo, useState } from 'react'
import { apiFetch, decodeJwtPayload, getToken } from '../lib/api'
import { projectApiPath, useProjectSlug } from '../lib/project'
import type { Delivery, DeliveryStatus, Material } from '../lib/types'
import MaterialPicker from '../components/MaterialPicker'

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
  const [unitCost, setUnitCost] = useState('')
  const [supplier, setSupplier] = useState('')
  const [status, setStatus] = useState<DeliveryStatus>('delivered')
  const [notes, setNotes] = useState('')
  const [receiptUrl, setReceiptUrl] = useState('')
  const [photoUrl, setPhotoUrl] = useState('')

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

  const canSave =
    Boolean(materialId) && qty.trim() && unitCost.trim() && receiptUrl.trim() && photoUrl.trim()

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
                  unit_cost: Number(unitCost || 0),
                  receipt_url: receiptUrl.trim(),
                  photo_url: photoUrl.trim(),
                  supplier,
                  status,
                  notes,
                }),
              })

              setQty('')
              setUnitCost('')
              setSupplier('')
              setNotes('')
              setReceiptUrl('')
              setPhotoUrl('')
              await refresh()
            } catch (err: any) {
              setError(err?.message ?? 'Failed to create delivery')
            }
          }}
        >
          <div className="field" style={{ marginTop: 0 }}>
            <label>Material</label>
            <MaterialPicker materials={materials} value={materialId} onChange={setMaterialId} placeholder="Search material…" />
          </div>
          <div className="field" style={{ marginTop: 0 }}>
            <label>Delivery date</label>
            <input type="date" title="Delivery date" aria-label="Delivery date" value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
          <div className="field" style={{ marginTop: 0 }}>
            <label>Quantity</label>
            <input title="Quantity delivered" aria-label="Quantity delivered" placeholder="Quantity" value={qty} onChange={(e) => setQty(e.target.value)} inputMode="decimal" />
          </div>
          <div className="field" style={{ marginTop: 0 }}>
            <label>Unit cost (as per DR)</label>
            <input title="Unit cost as per DR receipt" aria-label="Unit cost as per DR receipt" placeholder="Unit cost (as per DR)" value={unitCost} onChange={(e) => setUnitCost(e.target.value)} inputMode="decimal" />
          </div>
          <div className="field" style={{ marginTop: 0 }}>
            <label>Supplier</label>
            <input title="Supplier name" aria-label="Supplier name" placeholder="Supplier" value={supplier} onChange={(e) => setSupplier(e.target.value)} />
          </div>
          <div className="field" style={{ marginTop: 0 }}>
            <label>Status</label>
            <select title="Delivery status" aria-label="Delivery status" value={status} onChange={(e) => setStatus(e.target.value as DeliveryStatus)}>
              <option value="delivered">delivered</option>
              <option value="pending">pending</option>
              <option value="rejected">rejected</option>
            </select>
          </div>
          <div className="field" style={{ marginTop: 0 }}>
            <label>Notes (optional)</label>
            <input title="Notes (optional)" aria-label="Notes (optional)" placeholder="Notes (optional)" value={notes} onChange={(e) => setNotes(e.target.value)} />
          </div>
          <div className="field" style={{ marginTop: 0 }}>
            <label>Receipt URL (Google Drive)</label>
            <input title="Receipt URL (Google Drive link)" aria-label="Receipt URL (Google Drive link)" placeholder="Receipt URL" value={receiptUrl} onChange={(e) => setReceiptUrl(e.target.value)} />
          </div>
          <div className="field" style={{ marginTop: 0 }}>
            <label>Delivery photo URL (Google Drive)</label>
            <input title="Delivery photo URL (Google Drive link)" aria-label="Delivery photo URL (Google Drive link)" placeholder="Delivery photo URL" value={photoUrl} onChange={(e) => setPhotoUrl(e.target.value)} />
          </div>
          <button className="btn btnPrimary" disabled={!canSave}>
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
                <th className="num">Unit cost</th>
                <th className="num">Cost</th>
                <th>Supplier</th>
                <th>Status</th>
                <th>Evidence</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <Fragment key={r.id}>
                  <tr key={r.id}>
                    <td className="muted">{r.delivery_date}</td>
                    <td style={{ fontWeight: 600 }}>{materialName(r.material_id)}</td>
                    <td className="num">{r.quantity.toFixed(2)}</td>
                    <td className="num">{Number(r.unit_cost ?? 0).toFixed(2)}</td>
                    <td className="num">{(Number(r.quantity ?? 0) * Number(r.unit_cost ?? 0)).toFixed(2)}</td>
                    <td className="muted">{r.supplier || '—'}</td>
                    <td>
                      <span className="pill">{r.status}</span>
                    </td>
                    <td style={{ whiteSpace: 'nowrap' }}>
                      {r.receipt_url?.trim() ? (
                        <a
                          className="btn btnGhost"
                          href={r.receipt_url}
                          target="_blank"
                          rel="noreferrer"
                          title="Open receipt link"
                        >
                          Receipt
                        </a>
                      ) : (
                        <button className="btn btnGhost" disabled title="No receipt URL saved for this row">
                          Receipt
                        </button>
                      )}{' '}
                      {r.photo_url?.trim() ? (
                        <a className="btn btnGhost" href={r.photo_url} target="_blank" rel="noreferrer" title="Open photo link">
                          Photo
                        </a>
                      ) : (
                        <button className="btn btnGhost" disabled title="No photo URL saved for this row">
                          Photo
                        </button>
                      )}
                    </td>
                  </tr>
                </Fragment>
              ))}
              {!rows.length ? (
                <tr>
                  <td colSpan={8} className="muted">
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

