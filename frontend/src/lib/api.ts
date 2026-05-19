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
  if (fromEnv) return fromEnv
  // Dev default: Vite proxies /api → http://127.0.0.1:8000 (see vite.config.ts).
  if (import.meta.env.DEV) return '/api'
  return 'http://127.0.0.1:8000'
}

function networkErrorMessage(): string {
  const base = getApiBase()
  return `Cannot reach the API at ${base}. Start the backend with: uvicorn backend.app.main:app --reload --port 8000`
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
    res = await fetch(url, { ...init, headers })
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
    res = await fetch(`${getApiBase()}/auth/login`, {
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

