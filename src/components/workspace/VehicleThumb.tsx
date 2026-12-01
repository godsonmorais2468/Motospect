import { CategoryIcon } from '@/components/ui/Brand'
import { vehiclePicture } from '@/data/luxury'
import { usePhotoUrl } from '@/hooks/useData'
import type { InspectionSummary, Photograph } from '@/types'
import { cn } from '@/utils/format'

/** The vehicle's own captured photo, else a picture of its model, else its category icon on a soft tile. */
export function VehicleThumb({ summary, photo, className, iconClassName }: { summary: InspectionSummary; photo?: Photograph; className?: string; iconClassName?: string }) {
  const captured = usePhotoUrl(photo ?? null)
  const { make, model } = summary.booking.vehicle
  const url = captured ?? vehiclePicture(make, model)
  return (
    <span className={cn('relative grid shrink-0 place-items-center overflow-hidden rounded-xl bg-gradient-to-br from-brand-100 to-brand-200 text-accent', className)}>
      {url ? (
        <img src={url} alt={`${make} ${model}`} className="absolute inset-0 size-full object-cover" />
      ) : (
        <CategoryIcon icon={summary.inspection.template.categoryIcon} className={cn('size-6', iconClassName)} />
      )}
    </span>
  )
}
