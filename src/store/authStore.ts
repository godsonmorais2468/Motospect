import { create } from 'zustand'
import { RENAMED_PEOPLE } from '@/data/people'
import { authenticate } from '@/services/authService'
import type { Session } from '@/types'

const KEY = 'autovera.session'

function readSession(): Session | null {
  try {
    const raw = localStorage.getItem(KEY) ?? sessionStorage.getItem(KEY)
    if (!raw) return null
    const session = JSON.parse(raw) as Session
    // signed in before the app was called Motospect, or before the demo people were renamed
    return { ...session, email: session.email.replace(/@autovera\.demo$/, '@motospect.demo'), name: RENAMED_PEOPLE[session.name] ?? session.name }
  } catch {
    return null
  }
}

interface AuthState {
  session: Session | null
  login: (email: string, password: string, remember: boolean) => Promise<Session>
  logout: () => void
  updateSession: (patch: Partial<Session>) => void
}

/** Session token storage only — application data lives in IndexedDB. */
export const useAuthStore = create<AuthState>((set, get) => ({
  session: readSession(),
  async login(email, password, remember) {
    const session = await authenticate(email, password)
    try {
      localStorage.removeItem(KEY)
      sessionStorage.removeItem(KEY)
      ;(remember ? localStorage : sessionStorage).setItem(KEY, JSON.stringify(session))
    } catch {
      /* storage may be unavailable in private mode — session stays in memory */
    }
    set({ session })
    return session
  },
  logout() {
    try {
      localStorage.removeItem(KEY)
      sessionStorage.removeItem(KEY)
    } catch {
      /* ignore */
    }
    set({ session: null })
  },
  updateSession(patch) {
    const current = get().session
    if (!current) return
    const session = { ...current, ...patch }
    set({ session })
    try {
      const store = localStorage.getItem(KEY) ? localStorage : sessionStorage
      store.setItem(KEY, JSON.stringify(session))
    } catch {
      /* ignore */
    }
  },
}))
