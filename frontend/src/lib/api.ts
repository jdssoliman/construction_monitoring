import { useSyncExternalStore } from 'react'

export type Role = 'admin' | 'site_engineer' | 'management'

const tokenKey = 'cm_token'
const authListeners = new Set<() => void>()

function notifyAuthChange() {
  authListeners.forEach((cb) => cb())
}

function subscribeAuth(cb: () => void) {
  authListeners.add(cb)
  return () => authListeners.delete(cb)
}

export function getToken(): string | null {
  return localStorage.getItem(tokenKey)
}

/** Reactive token for components (updates on login/logout without a full navigation). */
export function useAuthToken(): string | null {
  return useSyncExternalStore(subscribeAuth, getToken, () => null)
}

export function setToken(token: string | null) {
  if (!token) localStorage.removeItem(tokenKey)
  else localStorage.setItem(tokenKey, token)
  notifyAuthChange()
}

export function getApiBase(): string {
  const fromEnv = (import.meta as any).env?.VITE_API_BASE as string | undefined
  const base = fromEnv || (import.meta.env.DEV ? '/api' : 'http://127.0.0.1:8000')
  return base.replace(/\/+$/, '')
}

const PROD_FETCH_TIMEOUT_MS = 120_000
const PROD_FETCH_RETRIES = 2
const PROD_RETRY_DELAY_MS = 8_000

function isHostedApi(base: string): boolean {
  return base.includes('onrender.com') || base.includes('vercel.app') || base.startsWith('https://')
}

function networkErrorMessage(): string {
  const base = getApiBase()
  if (import.meta.env.DEV) {
    return `Cannot reach the API at ${base}. Start the backend with: uvicorn backend.app.main:app --reload --port 8000`
  }
  return (
    `Cannot reach the API at ${base}. ` +
    `On Render free tier the server may take up to 2 minutes to wake up — wait and try again. ` +
    `Also confirm Render has DATABASE_URL (Neon) and ENV=production, and Vercel has VITE_API_BASE set to this URL (no /api suffix).`
  )
}

async function fetchWithRetry(url: string, init: RequestInit = {}): Promise<Response> {
  const hosted = isHostedApi(getApiBase())
  const retries = hosted ? PROD_FETCH_RETRIES : 0
  const timeoutMs = hosted ? PROD_FETCH_TIMEOUT_MS : 30_000

  let lastErr: unknown
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return await fetch(url, {
        ...init,
        signal: init.signal ?? AbortSignal.timeout(timeoutMs),
      })
    } catch (err) {
      lastErr = err
      if (attempt < retries) {
        await new Promise((r) => setTimeout(r, PROD_RETRY_DELAY_MS))
      }
    }
  }
  throw lastErr
}

export function decodeJwtPayload(token: string): any | null {
  try {
    const payload = token.split('.')[1]
    if (!payload) return null
    const json = atob(payload.replace(/-/g, '+').replace(/_/g, '/'))
    return JSON.parse(json)
  } catch {
    return null
  }
}

export async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const url = `${getApiBase()}${path}`
  const headers = new Headers(init.headers)
  headers.set('Accept', 'application/json')
  // Only default to JSON for string bodies; let the browser set multipart boundaries for FormData.
  if (typeof init.body === 'string' && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json')

  const token = getToken()
  if (token) headers.set('Authorization', `Bearer ${token}`)

  let res: Response
  try {
    res = await fetchWithRetry(url, { ...init, headers })
  } catch {
    throw new Error(networkErrorMessage())
  }
  if (res.status === 204) return undefined as T

  const isJson = res.headers.get('content-type')?.includes('application/json')
  const data = isJson ? await res.json() : await res.text()
  if (!res.ok) {
    const msg = typeof data === 'string' ? data : data?.detail ?? 'Request failed'
    throw new Error(msg)
  }
  return data as T
}

export async function login(username: string, password: string): Promise<string> {
  const body = new URLSearchParams()
  body.set('username', username)
  body.set('password', password)

  let res: Response
  try {
    res = await fetchWithRetry(`${getApiBase()}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
      body,
    })
  } catch {
    throw new Error(networkErrorMessage())
  }
  const data = await res.json()
  if (!res.ok) throw new Error(data?.detail ?? 'Login failed')
  return data.access_token as string
}

