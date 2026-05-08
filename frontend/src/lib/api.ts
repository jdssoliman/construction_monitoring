export type Role = 'admin' | 'site_engineer' | 'management'

const tokenKey = 'cm_token'

export function getToken(): string | null {
  return localStorage.getItem(tokenKey)
}

export function setToken(token: string | null) {
  if (!token) localStorage.removeItem(tokenKey)
  else localStorage.setItem(tokenKey, token)
}

export function getApiBase(): string {
  return (import.meta as any).env?.VITE_API_BASE ?? 'http://127.0.0.1:8000'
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

  const res = await fetch(url, { ...init, headers })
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

  const res = await fetch(`${getApiBase()}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
    body,
  })
  const data = await res.json()
  if (!res.ok) throw new Error(data?.detail ?? 'Login failed')
  return data.access_token as string
}

