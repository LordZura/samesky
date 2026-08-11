/**
 * One calm loading state for every page.
 *
 * Deliberately not a skeleton of any particular layout: a skeleton that does
 * not match what arrives is worse than no skeleton at all. This is the site's
 * own mark, breathing, for the fraction of a second it is usually up.
 */
export default function Loading() {
  return (
    <div className="grid min-h-[45svh] place-items-center">
      <div className="flex flex-col items-center gap-4" role="status" aria-live="polite">
        <svg viewBox="0 0 40 18" className="h-5 w-10 overflow-visible" fill="none" aria-hidden="true">
          <path
            d="M5 14C11 4 29 4 35 14"
            stroke="hsl(var(--hue-b) 80% 72% / 0.45)"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          <circle
            cx="5"
            cy="14"
            r="3"
            fill="hsl(var(--hue-a) 85% 66%)"
            className="animate-[pulse-dot_2.8s_ease-in-out_infinite]"
            style={{ transformOrigin: '5px 14px' }}
          />
          <circle
            cx="35"
            cy="14"
            r="3"
            fill="hsl(var(--hue-b) 85% 72%)"
            className="animate-[pulse-dot_2.8s_ease-in-out_infinite]"
            style={{ transformOrigin: '35px 14px', animationDelay: '-1.4s' }}
          />
        </svg>
        <span className="sr-only">loading</span>
      </div>
    </div>
  )
}
