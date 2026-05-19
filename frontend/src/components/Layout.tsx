import { Link, NavLink, Outlet, useLocation, useNavigate, useParams } from 'react-router-dom'
import type { NavLinkRenderProps } from 'react-router-dom'
import { useEffect, useMemo, useState } from 'react'
import {
  APP_DEV_CREDIT,
  APP_NAME,
  APP_NAME_FULL,
  APP_VERSION,
  COMPANY_LINE,
} from '../appMeta'
import { apiFetch, decodeJwtPayload, setToken, useAuthToken } from '../lib/api'
import type { Project } from '../lib/types'

function classNames(...xs: Array<string | false | null | undefined>) {
  return xs.filter(Boolean).join(' ')
}

export default function Layout() {
  const navigate = useNavigate()
  const loc = useLocation()
  const { projectSlug } = useParams()
  const token = useAuthToken()
  const payload = token ? decodeJwtPayload(token) : null
  const role = payload?.role as string | undefined
  const username = payload?.sub as string | undefined

  const [projects, setProjects] = useState<Project[]>([])
  const activeProjectSlug = projectSlug || 'default'

  useEffect(() => {
    if (!token) {
      setProjects([])
      return
    }
    let cancelled = false
    apiFetch<Project[]>('/projects')
      .then((ps) => {
        if (!cancelled) setProjects(ps)
      })
      .catch(() => {
        if (!cancelled) setProjects([])
      })
    return () => {
      cancelled = true
    }
  }, [token])

  const projectOptions = useMemo(() => {
    const seen = new Set<string>()
    const out: Project[] = []
    for (const p of projects) {
      if (!p?.slug || seen.has(p.slug)) continue
      seen.add(p.slug)
      out.push(p)
    }
    if (!out.find((p) => p.slug === 'default')) {
      out.unshift({
        id: 0,
        slug: 'default',
        name: 'Default',
        location: '',
        original_total_contract_price: 0,
        planned_cost_total: 0,
        delivered_cost_total: 0,
        start_date: null,
        target_end_date: null,
        created_at: '',
        variation_orders: [],
      })
    }
    return out
  }, [projects])

  function navigateToProject(nextSlug: string) {
    const current = loc.pathname
    if (current.startsWith('/p/')) {
      const parts = current.split('/')
      // ['', 'p', '{slug}', ...rest]
      if (parts.length >= 3) parts[2] = nextSlug
      navigate(parts.join('/'))
      return
    }
    navigate(`/p/${nextSlug}`)
  }

  return (
    <div className="appShell">
      <header className="topbar">
        <Link to={`/p/${activeProjectSlug}`} className="brand" title={`${APP_NAME} — ${APP_NAME_FULL}`}>
          <span className="brandTitle">{APP_NAME}</span>
          <span className="brandSubStack">
            <span className="brandSubFull">{APP_NAME_FULL}</span>
            <span className="brandSubCompany">{COMPANY_LINE}</span>
          </span>
        </Link>
        <div className="topbarRight">
          {token ? (
            <>
              <select
                value={activeProjectSlug}
                onChange={(e) => navigateToProject(e.target.value)}
                className="btn"
                style={{ padding: '8px 10px' }}
                aria-label="Active project"
                title="Active project"
              >
                {projectOptions.map((p) => (
                  <option key={p.slug} value={p.slug}>
                    {p.name}
                  </option>
                ))}
              </select>
              <div className="userChip">
                <div className="userChipMain">{username ?? 'user'}</div>
                <div className="userChipSub">{role ?? 'role'}</div>
              </div>
              <button
                className="btn btnGhost"
                onClick={() => {
                  setToken(null)
                  navigate('/login', { replace: true })
                }}
              >
                Log out
              </button>
            </>
          ) : (
            <Link className="btn btnPrimary" to="/login">
              Log in
            </Link>
          )}
        </div>
      </header>

      <div className="body">
        <aside className="sidebar">
          <NavLink
            to={`/p/${activeProjectSlug}`}
            end
            className={({ isActive }: NavLinkRenderProps) => classNames('navItem', isActive && 'navItemActive')}
          >
            Dashboard
          </NavLink>
          <NavLink
            to="/materials"
            className={({ isActive }: NavLinkRenderProps) => classNames('navItem', isActive && 'navItemActive')}
            style={{ display: role === 'admin' ? undefined : 'none' }}
          >
            Materials
          </NavLink>
          {role === 'admin' ? (
            <NavLink
              to="/projects"
              className={({ isActive }: NavLinkRenderProps) => classNames('navItem', isActive && 'navItemActive')}
            >
              Projects (Admin)
            </NavLink>
          ) : null}
          {role === 'admin' ? (
            <NavLink
              to="/users"
              className={({ isActive }: NavLinkRenderProps) => classNames('navItem', isActive && 'navItemActive')}
            >
              Users (Admin)
            </NavLink>
          ) : null}
          <NavLink
            to={`/p/${activeProjectSlug}/planning`}
            className={({ isActive }: NavLinkRenderProps) => classNames('navItem', isActive && 'navItemActive')}
          >
            Budgeted (BOM)
          </NavLink>
          <NavLink
            to={`/p/${activeProjectSlug}/deliveries`}
            className={({ isActive }: NavLinkRenderProps) => classNames('navItem', isActive && 'navItemActive')}
          >
            Deliveries
          </NavLink>
          <NavLink
            to={`/p/${activeProjectSlug}/usage`}
            className={({ isActive }: NavLinkRenderProps) => classNames('navItem', isActive && 'navItemActive')}
          >
            Daily Usage
          </NavLink>
          <NavLink
            to={`/p/${activeProjectSlug}/reports`}
            className={({ isActive }: NavLinkRenderProps) => classNames('navItem', isActive && 'navItemActive')}
          >
            Reports
          </NavLink>
        </aside>

        <main className="content">
          <Outlet />
        </main>
      </div>

      <footer className="appFooter" aria-label="Application credits">
        <div className="appFooterLine">
          {APP_NAME} <span className="appFooterVer">v{APP_VERSION}</span>
          <span className="appFooterSep">·</span>
          {APP_NAME_FULL}
        </div>
        <div className="appFooterLine appFooterCredit">
          {APP_DEV_CREDIT}
        </div>
      </footer>
    </div>
  )
}

