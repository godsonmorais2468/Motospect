import { create } from 'zustand'
import { uid } from '@/utils/format'

export type ToastTone = 'success' | 'error' | 'info' | 'warning'

export interface Toast {
  id: string
  tone: ToastTone
  title: string
  description?: string
}

export interface ConfirmOptions {
  title: string
  description?: string
  confirmLabel?: string
  cancelLabel?: string
  tone?: 'primary' | 'danger'
}

interface ConfirmState extends ConfirmOptions {
  open: boolean
  resolve?: (v: boolean) => void
}

interface AppState {
  sidebarCollapsed: boolean
  mobileNavOpen: boolean
  toasts: Toast[]
  confirm: ConfirmState
  toggleSidebar: () => void
  setMobileNav: (open: boolean) => void
  pushToast: (t: Omit<Toast, 'id'>) => void
  dismissToast: (id: string) => void
  askConfirm: (o: ConfirmOptions) => Promise<boolean>
  closeConfirm: (result: boolean) => void
}

const readCollapsed = () => {
  try {
    return localStorage.getItem('autovera.sidebar') === 'collapsed'
  } catch {
    return false
  }
}

export const useAppStore = create<AppState>((set, get) => ({
  sidebarCollapsed: readCollapsed(),
  mobileNavOpen: false,
  toasts: [],
  confirm: { open: false, title: '' },
  toggleSidebar() {
    const next = !get().sidebarCollapsed
    try {
      localStorage.setItem('autovera.sidebar', next ? 'collapsed' : 'expanded')
    } catch {
      /* ignore */
    }
    set({ sidebarCollapsed: next })
  },
  setMobileNav: (open) => set({ mobileNavOpen: open }),
  pushToast(t) {
    const id = uid('t_')
    set((s) => ({ toasts: [...s.toasts.slice(-3), { ...t, id }] }))
    setTimeout(() => get().dismissToast(id), t.tone === 'error' ? 6000 : 4000)
  },
  dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
  askConfirm(o) {
    return new Promise<boolean>((resolve) => set({ confirm: { ...o, open: true, resolve } }))
  },
  closeConfirm(result) {
    const { resolve } = get().confirm
    resolve?.(result)
    set((s) => ({ confirm: { ...s.confirm, open: false, resolve: undefined } }))
  },
}))

export const toast = {
  success: (title: string, description?: string) => useAppStore.getState().pushToast({ tone: 'success', title, description }),
  error: (title: string, description?: string) => useAppStore.getState().pushToast({ tone: 'error', title, description }),
  info: (title: string, description?: string) => useAppStore.getState().pushToast({ tone: 'info', title, description }),
  warning: (title: string, description?: string) => useAppStore.getState().pushToast({ tone: 'warning', title, description }),
}

export const confirmDialog = (o: ConfirmOptions) => useAppStore.getState().askConfirm(o)
