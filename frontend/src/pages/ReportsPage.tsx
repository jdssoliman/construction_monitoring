import { useState } from 'react'
import { getApiBase, getToken } from '../lib/api'
import { useProjectSlug } from '../lib/project'

function downloadUrl(path: string) {
  const base = getApiBase()
  const token = getToken()
  const url = new URL(`${base}${path}`)
  // For simple downloads, we attach token via Authorization by fetching + blob.
  return { url: url.toString(), token }
}

async function downloadFile(path: string, filename: string) {
  const { url, token } = downloadUrl(path)
  const res = await fetch(url, { headers: token ? { Authorization: `Bearer ${token}` } : {} })
  if (!res.ok) {
    const text = await res.text()
    throw new Error(text || 'Download failed')
  }
  const blob = await res.blob()
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(a.href), 5000)
}

export default function ReportsPage() {
  const projectSlug = useProjectSlug()
  const [error, setError] = useState<string | null>(null)

  const basePath = `/projects/${encodeURIComponent(projectSlug)}/reports`

  return (
    <div className="page">
      <div className="pageHeader">
        <div>
          <h1 style={{ margin: 0 }}>Reports</h1>
          <div className="muted">Exportable CSVs for management and site engineers.</div>
        </div>
      </div>

      {error ? <div className="alert alertError">{error}</div> : null}

      <div className="grid3">
        <div className="card">
          <div className="cardTitle">Inventory rollup</div>
          <div className="muted">Planned vs delivered vs consumed, on-hand and variance.</div>
          <div style={{ marginTop: 12 }}>
            <button
              className="btn btnPrimary"
              onClick={async () => {
                setError(null)
                try {
                    await downloadFile(`${basePath}/inventory.csv`, 'inventory.csv')
                } catch (e: any) {
                  setError(e?.message ?? 'Export failed')
                }
              }}
            >
              Download CSV
            </button>
          </div>
        </div>

        <div className="card">
          <div className="cardTitle">Deliveries</div>
          <div className="muted">Delivery history by date/material/supplier/status.</div>
          <div style={{ marginTop: 12 }}>
            <button
              className="btn btnPrimary"
              onClick={async () => {
                setError(null)
                try {
                    await downloadFile(`${basePath}/deliveries.csv`, 'deliveries.csv')
                } catch (e: any) {
                  setError(e?.message ?? 'Export failed')
                }
              }}
            >
              Download CSV
            </button>
          </div>
        </div>

        <div className="card">
          <div className="cardTitle">Usage</div>
          <div className="muted">Daily consumption logs.</div>
          <div style={{ marginTop: 12 }}>
            <button
              className="btn btnPrimary"
              onClick={async () => {
                setError(null)
                try {
                    await downloadFile(`${basePath}/usage.csv`, 'usage.csv')
                } catch (e: any) {
                  setError(e?.message ?? 'Export failed')
                }
              }}
            >
              Download CSV
            </button>
          </div>
        </div>
      </div>

      <div className="card" style={{ marginTop: 16 }}>
        <div className="cardTitle">Notes</div>
        <div className="muted">
          These exports are protected by roles (Management/Admin). If you need PDF output, we can generate a formatted
          PDF server-side later.
        </div>
      </div>
    </div>
  )
}

