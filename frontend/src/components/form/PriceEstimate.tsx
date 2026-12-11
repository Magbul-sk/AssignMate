import { Handshake, Tag } from 'lucide-react'
import { AnimatedNumber } from '@/components/common/AnimatedNumber'
import { useConfig } from '@/context/ConfigContext'
import { cn } from '@/lib/utils'
import { calculateEstimatedPrice, formatPrice } from '@/utils/pricing'

interface PriceEstimateProps {
  weightage: string
  className?: string
  variant?: 'card' | 'compact'
}

/** Shows only the estimated price (never the formula) and that it is negotiable. */
export function PriceEstimate({ weightage, className, variant = 'card' }: PriceEstimateProps) {
  const { config } = useConfig()
  const price = calculateEstimatedPrice(weightage)
  const fmt = (n: number) => formatPrice(n, config)
  const value =
    price === null ? <span className="text-muted-foreground/50">—</span> : <AnimatedNumber value={price} format={fmt} />

  if (variant === 'compact') {
    return (
      <div className={cn('rounded-2xl bg-white/[0.04] p-4 ring-1 ring-white/[0.07]', className)}>
        <p className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">Estimated price</p>
        <p className="mt-1 font-display text-2xl font-bold text-white">{value}</p>
        <p className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground">
          {price === null ? (
            'Enter weightage to see it'
          ) : (
            <>
              <Handshake className="size-3.5 text-emerald-300" /> Negotiable
            </>
          )}
        </p>
      </div>
    )
  }

  return (
    <div
      className={cn(
        'relative overflow-hidden rounded-2xl bg-gradient-to-br from-electric/[0.14] via-white/[0.03] to-violet-brand/[0.12] p-5 ring-1 ring-electric/25',
        className,
      )}
      aria-live="polite"
    >
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className="grid size-10 place-items-center rounded-xl bg-electric/20 text-electric">
            <Tag className="size-5" />
          </span>
          <div>
            <p className="text-sm font-semibold text-white">Estimated price</p>
            <p className="flex items-center gap-1 text-xs text-emerald-300">
              <Handshake className="size-3.5" /> Negotiable
            </p>
          </div>
        </div>
        <p className="font-display text-3xl font-extrabold text-white">{value}</p>
      </div>
      <p className="mt-3 text-xs text-muted-foreground">
        This is an estimate and it’s negotiable – we’ll agree the final price with you after reviewing your request.
        {!config.currency_confirmed && ' Currency will be confirmed when we contact you.'}
      </p>
    </div>
  )
}
