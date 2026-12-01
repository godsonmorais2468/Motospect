import {
  dexieCategoryRepository,
  dexieInspectionRepository,
  dexiePhotoRepository,
  dexieSettingsRepository,
  dexieUserRepository,
} from './dexieRepositories'
import type { CategoryRepository, InspectionRepository, PhotoRepository, SettingsRepository, UserRepository } from './types'

/**
 * Single switch point for the storage backend.
 * Replace these with Supabase implementations of the same interfaces in a later phase.
 */
export const inspectionRepo: InspectionRepository = dexieInspectionRepository
export const photoRepo: PhotoRepository = dexiePhotoRepository
export const userRepo: UserRepository = dexieUserRepository
export const settingsRepo: SettingsRepository = dexieSettingsRepository
export const categoryRepo: CategoryRepository = dexieCategoryRepository

export type { NewBookingInput } from './types'
