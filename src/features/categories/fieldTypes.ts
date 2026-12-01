import { Camera, Heading, SquareCheck, Type } from 'lucide-react'
import type { FieldType } from '@/types'

export const FIELD_TYPES: { id: FieldType; label: string; hint: string; icon: typeof Type }[] = [
  { id: 'check', label: 'Checkpoint', hint: 'OK / Minor / Major / N/A', icon: SquareCheck },
  { id: 'heading', label: 'Heading', hint: 'A sub-title in the form and report', icon: Heading },
  { id: 'text', label: 'Text', hint: 'Inspector writes an answer', icon: Type },
  { id: 'image', label: 'Photo', hint: 'Inspector captures with the camera', icon: Camera },
]
