/** Compass mark: two contour rings and a north needle. */
export function Logo({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" focusable="false">
      <circle cx="16" cy="16" r="14" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <circle
        cx="16"
        cy="16"
        r="9"
        fill="none"
        stroke="currentColor"
        strokeWidth="1"
        opacity="0.5"
      />
      <path d="M16 4.5 19 16h-6z" fill="var(--waypoint)" />
      <path d="M16 27.5 13 16h6z" fill="currentColor" />
    </svg>
  )
}
