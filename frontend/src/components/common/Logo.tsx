import { cn } from '@/lib/utils'

/**
 * Wordmark in the Illdy manner: bold Poppins with a yellow dot.
 * The text takes the surrounding colour, so it works on the photo hero, white bars and dark sections.
 */
export function Logo({ className, showText = true }: { className?: string; showText?: boolean }) {
  return (
    <span className={cn('inline-flex items-center gap-2.5', className)}>
      <span className="relative grid size-9 place-items-center rounded-md bg-sun shadow-[0_6px_18px_-8px_rgba(241,210,4,0.9)]">
        <svg viewBox="0 0 64 64" className="size-6" aria-hidden="true">
          <path d="M20 46 L32 16 L44 46" fill="none" stroke="#222f36" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M25 36 H39" stroke="#222f36" strokeWidth="5.5" strokeLinecap="round" />
          <circle cx="47" cy="17" r="4.5" fill="#222f36" />
        </svg>
      </span>
      {showText && (
        <span className="font-display text-xl font-bold tracking-tight text-current">
          AssignMate<span className="text-sun">.</span>
        </span>
      )}
    </span>
  )
}
