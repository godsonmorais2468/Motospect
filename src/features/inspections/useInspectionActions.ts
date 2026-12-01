import { useMemo } from 'react'
import { inspectionRepo, photoRepo } from '@/database/repositories'
import { forgetPhotoUrl } from '@/hooks/useData'
import { toast } from '@/store/appStore'
import { trackSave } from '@/store/inspectionStore'
import type { DamageRecord, ExtraBlock, InspectionBundle, InspectionItemResult, ItemStatus, ObdCode, TyreRecord, VehicleDocuments } from '@/types'

/** All persistence for an inspection in one place — used by the inspector wizard and the admin review workspace. */
export function useInspectionActions(bundle: InspectionBundle | null | undefined) {
  const id = bundle?.inspection.id
  return useMemo(() => {
    const guard = async <T>(fn: () => Promise<T>) => {
      try {
        return await trackSave(fn)
      } catch (e) {
        toast.error('Could not save change', (e as Error).message)
        throw e
      }
    }
    return {
      setItem: (itemId: string, patch: Partial<InspectionItemResult>) => guard(() => inspectionRepo.upsertItem(id!, itemId, patch)),
      setItemStatus: (itemId: string, status: ItemStatus) => {
        const patch: Partial<InspectionItemResult> = { status }
        if (status === 'ok' || status === 'na') patch.defects = []
        if (status === 'na') patch.measurement = null
        return guard(() => inspectionRepo.upsertItem(id!, itemId, patch))
      },
      bulkStatus: (itemIds: string[], status: ItemStatus) => guard(() => inspectionRepo.bulkSetStatus(id!, itemIds, status)),
      addItemPhoto: async (itemId: string, photoId: string) => {
        const latest = (await inspectionRepo.getBundle(id!))?.items[itemId]
        return guard(() => inspectionRepo.upsertItem(id!, itemId, { photoIds: [...(latest?.photoIds ?? []), photoId] }))
      },
      removeItemPhoto: async (itemId: string, photoId: string) => {
        const latest = (await inspectionRepo.getBundle(id!))?.items[itemId]
        await guard(async () => {
          await inspectionRepo.upsertItem(id!, itemId, { photoIds: (latest?.photoIds ?? []).filter((p) => p !== photoId) })
          await photoRepo.remove(photoId)
        })
        forgetPhotoUrl(photoId)
      },
      setDocuments: (patch: Partial<VehicleDocuments>) => guard(() => inspectionRepo.patchDocuments(id!, patch)),
      editExtras: (change: (list: ExtraBlock[]) => ExtraBlock[]) => guard(() => inspectionRepo.editExtras(id!, change)),
      saveDamage: (record: DamageRecord) => guard(() => inspectionRepo.saveDamage(record)),
      deleteDamage: (recordId: string) => guard(() => inspectionRepo.deleteDamage(recordId)),
      saveTyre: (record: TyreRecord) => guard(() => inspectionRepo.saveTyre(record)),
      setObd: (patch: { obdScanDone?: boolean | null; obdCodes?: ObdCode[] }) => guard(() => inspectionRepo.updateInspection(id!, patch)),
      setInspection: (patch: Parameters<typeof inspectionRepo.updateInspection>[1]) => guard(() => inspectionRepo.updateInspection(id!, patch)),
      removePhoto: async (photoId: string) => {
        await guard(() => photoRepo.remove(photoId))
        forgetPhotoUrl(photoId)
      },
    }
  }, [id])
}

export type InspectionActions = ReturnType<typeof useInspectionActions>
