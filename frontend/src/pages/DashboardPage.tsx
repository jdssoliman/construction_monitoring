import { useEffect, useMemo, useState } from 'react'
import { apiFetch } from '../lib/api'
import { projectApiPath, useProjectSlug } from '../lib/project'
import type { Dashboard } from '../lib/types'

export default function DashboardPage() {
  const projectSlug = useProjectSlug()
  const [data, setData] = useState<Dashboard | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    apiFetch<Dashboard>(projectApiPath(projectSlug, '/dashboard'))
      .then((d) => {
        if (cancelled) return
        setData(d)
        setError(null)
      })
      .catch((e) => {
        if (cancelled) return
        setError(e?.message ?? 'Failed to load dashboard')
      })
      .finally(() => {
        if (cancelled) return
        setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [projectSlug])

  const rollupTop = useMemo(() => (data?.rollup ?? []).slice(0, 12), [data])

  function rowClass(r: Dashboard['rollup'][number]) {
    const planned = r.planned_quantity
    const delivered = r.delivered_quantity
    const onHand = r.on_hand_quantity
    const remaining = r.remaining_to_deliver

    // Highlight rules (v1):
    // - Low stock risk: remaining_to_deliver > 0 AND on-hand is very low vs plan.
    //   - Critical: on-hand <= 0
    //   - Warning: planned > 0 AND on-hand < 5% of plan
    // - Over-delivered: planned > 0 AND delivered > plan by 5%+
    if (remaining > 0 && onHand <= 0) return 'rowCritical'
    if (remaining > 0 && planned > 0 && onHand / planned < 0.05) return 'rowWarn'
    if (planned > 0 && delivered / planned > 1.05) return 'rowOver'
    return ''
  }

  return (
    <div className="page">
      <div className="pageHeader">
        <div>
          <h1 style={{ margin: 0 }}>Dashboard</h1>
          <div className="muted">Alerts and inventory status vs budget.</div>
        </div>
      </div>

      {loading ? <div className="card">Loading…</div> : null}
      {error ? <div className="alert alertError">{error}</div> : null}

      {data ? (
        <>
          {data.alerts.length ? (
            <div className="card">
              <div className="cardTitle">Alerts</div>
              <div className="list">
                {data.alerts.map((a, idx) => (
                  <div key={idx} className="listRow">
                    <div className="pill">{a.type}</div>
                    <div style={{ fontWeight: 600 }}>{a.material}</div>
                    <div className="muted">{a.message}</div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="card">
              <div className="cardTitle">Alerts</div>
              <div className="muted">No alerts right now.</div>
            </div>
          )}

          <div className="card" style={{ marginTop: 16 }}>
            <div className="cardTitle">Inventory rollup</div>
            <div className="muted" style={{ marginBottom: 10 }}>
              Highlighting: <span className="legend legendCritical">Low stock risk</span>{' '}
              <span className="legend legendWarn">Low stock (warning)</span>{' '}
              <span className="legend legendOver">Over-delivered</span>
            </div>
            <div className="tableWrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Material</th>
                    <th>Unit</th>
                    <th className="num">Budget</th>
                    <th className="num">Delivered</th>
                    <th className="num">Installed</th>
                    <th className="num">Stocks Remaining</th>
                    <th className="num">to Deliver (Remaining)</th>
                  </tr>
                </thead>
                <tbody>
                  {rollupTop.map((r) => (
                    <tr key={r.material_id} className={rowClass(r)}>
                      <td style={{ fontWeight: 600 }}>{r.name}</td>
                      <td className="muted">{r.unit}</td>
                      <td className="num">{r.planned_quantity.toFixed(2)}</td>
                      <td className="num">{r.delivered_quantity.toFixed(2)}</td>
                      <td className="num">{r.consumed_quantity.toFixed(2)}</td>
                      <td className="num">{r.on_hand_quantity.toFixed(2)}</td>
                      <td className="num">{r.remaining_to_deliver.toFixed(2)}</td>
                    </tr>
                  ))}
                  {data.rollup.length > rollupTop.length ? (
                    <tr>
                      <td colSpan={7} className="muted">
                        Showing {rollupTop.length} of {data.rollup.length}. See Reports for export.
                      </td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </div>
          </div>
        </>
      ) : null}
    </div>
  )
}

