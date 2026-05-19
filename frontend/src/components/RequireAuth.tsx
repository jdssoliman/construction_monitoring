import { Navigate, useLocation } from 'react-router-dom'
import { useAuthToken } from '../lib/api'

export default function RequireAuth({ children }: { children: React.ReactNode }) {
  const token = useAuthToken()
  const loc = useLocation()
  if (!token) return <Navigate to="/login" replace state={{ from: loc.pathname }} />
  return <>{children}</>
}

