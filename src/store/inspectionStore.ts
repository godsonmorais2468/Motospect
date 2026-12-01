import { create } from 'zustand'

type SaveState = 'idle' | 'saving' | 'saved' | 'error'

interface InspectionUiState {
  saveState: SaveState
  lastSavedAt: number | null
  pending: number
  stepByInspection: Record<string, number>
  focusItemId: string | null
  beginSave: () => void
  endSave: (ok?: boolean) => void
  setStep: (inspectionId: string, step: number) => void
  setFocusItem: (id: string | null) => void
}

export const useInspectionStore = create<InspectionUiState>((set) => ({
  saveState: 'idle',
  lastSavedAt: null,
  pending: 0,
  stepByInspection: {},
  focusItemId: null,
  beginSave: () => set((s) => ({ pending: s.pending + 1, saveState: 'saving' })),
  endSave: (ok = true) =>
    set((s) => {
      const pending = Math.max(0, s.pending - 1)
      return { pending, saveState: ok ? (pending ? 'saving' : 'saved') : 'error', lastSavedAt: ok ? Date.now() : s.lastSavedAt }
    }),
  setStep: (inspectionId, step) => set((s) => ({ stepByInspection: { ...s.stepByInspection, [inspectionId]: step } })),
  setFocusItem: (id) => set({ focusItemId: id }),
}))

/** Wraps a persistence call so the "Saved" indicator reflects it. */
export async function trackSave<T>(fn: () => Promise<T>): Promise<T> {
  const { beginSave, endSave } = useInspectionStore.getState()
  beginSave()
  try {
    const r = await fn()
    endSave(true)
    return r
  } catch (e) {
    endSave(false)
    throw e
  }
}
