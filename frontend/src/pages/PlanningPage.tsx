import { useEffect, useMemo, useState } from 'react'
import { apiFetch, decodeJwtPayload, getToken } from '../lib/api'
import { projectApiPath, useProjectSlug } from '../lib/project'
import type { Material, PlannedMaterial } from '../lib/types'
import MaterialPicker from '../components/MaterialPicker'

export default function PlanningPage() {
  const projectSlug = useProjectSlug()
  const [materials, setMaterials] = useState<Material[]>([])
  const [planned, setPlanned] = useState<PlannedMaterial[]>([])
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  const [materialId, setMaterialId] = useState<number | ''>('')
  const [plannedQty, setPlannedQty] = useState('')
  const [unitCost, setUnitCost] = useState('')

  const isAdmin = useMemo(() => {
    const t = getToken()
    const role = t ? (decodeJwtPayload(t)?.role as string | undefined) : undefined
    return role === 'admin'
  }, [])

  async function refresh() {
    setLoading(true)
    try {
      const [m, p] = await Promise.all([
        apiFetch<Material[]>('/materials'),
        apiFetch<PlannedMaterial[]>(projectApiPath(projectSlug, '/planning')),
      ])
      setMaterials(m)
      setPlanned(p)
      setError(null)
    } catch (e: any) {
      setError(e?.message ?? 'Failed to load planning')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    refresh()
  }, [projectSlug])

  const plannedByMaterial = useMemo(() => {
    const map = new Map<number, PlannedMaterial>()
    for (const p of planned) map.set(p.material_id, p)
    return map
  }, [planned])

  return (
    <div className="page">
      <div className="pageHeader">
        <div>
          <h1 style={{ margin: 0 }}>Budgeted Materials (BOM)</h1>
          <div className="muted">Planned quantities at project start. The dashboard compares delivered vs planned.</div>
        </div>
        <button className="btn btnGhost" onClick={refresh}>
          Refresh
        </button>
      </div>

      {error ? <div className="alert alertError">{error}</div> : null}
      {loading ? <div className="card">Loading…</div> : null}

      <div className="card">
        <div className="cardTitle">Set planned quantity {isAdmin ? '(Admin)' : '(view only)'}</div>
        <form
          className="formRow"
          onSubmit={async (e) => {
            e.preventDefault()
            setError(null)
            if (!isAdmin) {
              setError('Only Admin can update the bill of materials.')
              return
            }
            if (!materialId) return
            try {
              await apiFetch<PlannedMaterial>(projectApiPath(projectSlug, '/planning'), {
                method: 'POST',
                body: JSON.stringify({
                  material_id: materialId,
                  planned_quantity: Number(plannedQty || 0),
                  unit_cost: Number(unitCost || 0),
                }),
              })
              setMaterialId('')
              setPlannedQty('')
              setUnitCost('')
              await refresh()
            } catch (err: any) {
              setError(err?.message ?? 'Failed to save planned quantity')
            }
          }}
        >
          <div className="field" style={{ marginTop: 0 }}>
            <label>Material</label>
            <MaterialPicker materials={materials} value={materialId} onChange={setMaterialId} placeholder="Search material…" />
          </div>
          <div className="field" style={{ marginTop: 0 }}>
            <label>Planned quantity</label>
            <input
              placeholder="Planned quantity"
              title="Planned quantity"
              aria-label="Planned quantity"
              value={plannedQty}
              onChange={(e) => setPlannedQty(e.target.value)}
              inputMode="decimal"
            />
          </div>
          <div className="field" style={{ marginTop: 0 }}>
            <label>Unit cost (planned)</label>
            <input
              placeholder="Unit cost (planned)"
              title="Unit cost (planned)"
              aria-label="Unit cost (planned)"
              value={unitCost}
              onChange={(e) => setUnitCost(e.target.value)}
              inputMode="decimal"
            />
          </div>
          <button className="btn btnPrimary" disabled={!materialId || !plannedQty.trim()}>
            Save
          </button>
        </form>
        <div className="hint">Tip: add all materials first, then input planned quantities.</div>
      </div>

      <div className="card" style={{ marginTop: 16 }}>
        <div className="cardTitle">Current plan</div>
        <div className="tableWrap">
          <table className="table">
            <thead>
              <tr>
                <th>Material</th>
                <th>Unit</th>
                <th className="num">Planned</th>
                <th className="num">Unit cost</th>
                <th className="num">Planned cost</th>
              </tr>
            </thead>
            <tbody>
              {materials.map((m) => {
                const p = plannedByMaterial.get(m.id)
                const plannedQuantity = Number(p?.planned_quantity ?? 0)
                const plannedUnitCost = Number(p?.unit_cost ?? 0)
                const plannedCost = plannedQuantity * plannedUnitCost
                return (
                  <tr key={m.id}>
                    <td style={{ fontWeight: 600 }}>{m.name}</td>
                    <td className="muted">{m.unit}</td>
                    <td className="num">{p ? p.planned_quantity.toFixed(2) : '—'}</td>
                    <td className="num">{p ? plannedUnitCost.toFixed(2) : '—'}</td>
                    <td className="num">{p ? plannedCost.toFixed(2) : '—'}</td>
                  </tr>
                )
              })}
              {!materials.length ? (
                <tr>
                  <td colSpan={5} className="muted">
                    Add materials first.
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

