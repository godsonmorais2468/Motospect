import { db } from '@/database/db'
import { userRepo } from '@/database/repositories'
import type { Session } from '@/types'

/**
 * PROTOTYPE AUTHENTICATION — credentials are compared in the browser against
 * seeded demo users. Replace with a real identity provider before production.
 */
export async function authenticate(email: string, password: string): Promise<Session> {
  const user = await userRepo.findByEmail(email)
  if (!user || user.password !== password) throw new Error('Incorrect email or password')
  if (user.role === 'inspector' && user.inspectorId) {
    const inspector = await db.inspectors.get(user.inspectorId)
    if (inspector?.status === 'inactive') throw new Error('This inspector account is deactivated. Contact your administrator.')
  }
  return { userId: user.id, name: user.name, email: user.email, role: user.role, title: user.title, inspectorId: user.inspectorId }
}

export const DEMO_ACCOUNTS = [
  { role: 'admin' as const, label: 'Admin', email: 'admin@motospect.demo', password: 'Admin@123', description: 'Operations dashboard, reviews and reports' },
  { role: 'inspector' as const, label: 'Inspector', email: 'inspector@motospect.demo', password: 'Inspector@123', description: 'Mobile field inspection workflow' },
]
