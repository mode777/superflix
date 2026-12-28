import { useMediaQuery } from '@/lib/useMediaQuery';

/**
 * Phones, in either orientation: touch is the primary pointer and the smaller
 * viewport dimension is 600 CSS pixels or less. The width branch covers
 * portrait and the height branch landscape; desktops and tablets keep the
 * keyboard and gamepad layout.
 */
export const PHONE_MEDIA_QUERY =
  '(pointer: coarse) and (max-width: 600px), (pointer: coarse) and (max-height: 600px)';

export function usePhone(): boolean {
  return useMediaQuery(PHONE_MEDIA_QUERY);
}
