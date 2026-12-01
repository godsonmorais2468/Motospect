import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { useAuthStore } from '@/store/authStore'
import type { Role } from '@/types'

function homeFor(role: Role) {
  return role === 'admin' ? '/admin/dashboard' : '/inspector/jobs'
}


export function RequireRole({ role, children }: { role: Role; children: ReactNode }) {
  const session = useAuthStore((s) => s.session)
  const location = useLocation()
  if (!session) return <Navigate to="/login" replace state={{ from: location.pathname }} />
  if (session.role !== role) return <Navigate to={homeFor(session.role)} replace />
  return <>{children}</>
}

export function RootRedirect() {
  const session = useAuthStore((s) => s.session)
  return <Navigate to={session ? homeFor(session.role) : '/login'} replace />
}
