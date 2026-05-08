import { Fragment, useEffect, useMemo, useState } from 'react'
import { apiFetch, decodeJwtPayload, getToken } from '../lib/api'
import { projectApiPath, useProjectSlug } from '../lib/project'
import type { Material, Usage } from '../lib/types'
import MaterialPicker from '../components/MaterialPicker'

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
  const [evidenceUrl, setEvidenceUrl] = useState('')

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
                  evidence_url: evidenceUrl.trim(),
                  notes,
                }),
              })
              setQty('')
              setNotes('')
              setEvidenceUrl('')
              await refresh()
            } catch (err: any) {
              setError(err?.message ?? 'Failed to create usage')
            }
          }}
        >
          <div className="field" style={{ marginTop: 0 }}>
            <label>Material</label>
            <MaterialPicker materials={materials} value={materialId} onChange={setMaterialId} placeholder="Search material…" />
          </div>
          <div className="field" style={{ marginTop: 0 }}>
            <label>Usage date</label>
            <input type="date" title="Usage date" aria-label="Usage date" value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
          <div className="field" style={{ marginTop: 0 }}>
            <label>Quantity used</label>
            <input title="Quantity used" aria-label="Quantity used" placeholder="Quantity used" value={qty} onChange={(e) => setQty(e.target.value)} inputMode="decimal" />
          </div>
          <div className="field" style={{ marginTop: 0 }}>
            <label>Notes (optional)</label>
            <input title="Notes (optional)" aria-label="Notes (optional)" placeholder="Notes (optional)" value={notes} onChange={(e) => setNotes(e.target.value)} />
          </div>
          <div className="field" style={{ marginTop: 0 }}>
            <label>Photo URL (Google Drive)</label>
            <input
              title="Photo URL (Google Drive link)"
              aria-label="Photo URL (Google Drive link)"
              placeholder="Photo URL (Google Drive)"
              value={evidenceUrl}
              onChange={(e) => setEvidenceUrl(e.target.value)}
            />
          </div>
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
                <th>Evidence</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <Fragment key={r.id}>
                  <tr key={r.id}>
                    <td className="muted">{r.usage_date}</td>
                    <td style={{ fontWeight: 600 }}>{materialName(r.material_id)}</td>
                    <td className="num">{r.quantity_used.toFixed(2)}</td>
                    <td className="muted">{r.notes || '—'}</td>
                    <td style={{ whiteSpace: 'nowrap' }}>
                      {r.evidence_url?.trim() ? (
                        <a className="btn btnGhost" href={r.evidence_url} target="_blank" rel="noreferrer" title="Open photo">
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
                  <td colSpan={5} className="muted">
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

