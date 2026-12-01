import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useState } from 'react'
import { db } from '@/database/db'
import { categoryRepo, inspectionRepo, settingsRepo, userRepo } from '@/database/repositories'
import { DEFAULT_SETTINGS } from '@/data/defaultSettings'
import type { AppSettings, InspectionBundle, Photograph } from '@/types'

export function useSettings(): AppSettings {
  return useLiveQuery(() => settingsRepo.get(), [], DEFAULT_SETTINGS) ?? DEFAULT_SETTINGS
}

export function useInspectionSummaries() {
  return useLiveQuery(() => inspectionRepo.listSummaries(), [])
}

/** undefined while loading, null when the inspection does not exist. */
export function useInspectionBundle(id: string | undefined): InspectionBundle | null | undefined {
  return useLiveQuery(async () => (id ? ((await inspectionRepo.getBundle(id)) ?? null) : null), [id])
}

export function useInspectors() {
  return useLiveQuery(() => userRepo.listInspectors(), [])
}

export function useCategories() {
  return useLiveQuery(() => categoryRepo.list(), [])
}

/** undefined while loading, null when the category does not exist. */
export function useCategory(id: string | undefined) {
  return useLiveQuery(async () => (id ? ((await categoryRepo.get(id)) ?? null) : null), [id])
}

export function useCategoryUsage() {
  return useLiveQuery(() => categoryRepo.usage(), [])
}

const urlCache = new Map<string, string>()

/** Object URL for a stored photograph; null for seeded demo photos (rendered as illustrations). */
export function usePhotoUrl(photo: Photograph | string | undefined | null) {
  const id = typeof photo === 'string' ? photo : photo?.id
  const [url, setUrl] = useState<string | null>(() => (id ? (urlCache.get(id) ?? null) : null))
  useEffect(() => {
    let alive = true
    if (!id) {
      setUrl(null)
      return
    }
    const cached = urlCache.get(id)
    if (cached) {
      setUrl(cached)
      return
    }
    const resolve = async () => {
      const p = typeof photo === 'object' && photo?.blob ? photo : await db.photographs.get(id)
      if (!alive || !p?.blob) {
        if (alive) setUrl(null)
        return
      }
      const u = URL.createObjectURL(p.blob)
      urlCache.set(id, u)
      setUrl(u)
    }
    void resolve()
    return () => {
      alive = false
    }
  }, [id, photo])
  return url
}

export function forgetPhotoUrl(id: string) {
  const u = urlCache.get(id)
  if (u) URL.revokeObjectURL(u)
  urlCache.delete(id)
}

export function usePhoto(id: string | undefined | null) {
  return useLiveQuery(async () => (id ? ((await db.photographs.get(id)) ?? null) : null), [id])
}
