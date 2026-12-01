/** Short vibration on supported phones — confirms taps when the inspector isn't looking at the screen. */
export function haptic(pattern: number | number[] = 8) {
  try {
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) navigator.vibrate(pattern)
  } catch {
    /* unsupported — ignore */
  }
}
