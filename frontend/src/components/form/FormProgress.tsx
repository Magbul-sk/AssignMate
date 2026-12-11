import { Check } from 'lucide-react'
import { motion } from 'motion/react'
import { FORM_STEPS } from '@/data/content'
import { cn } from '@/lib/utils'

interface FormProgressProps {
  step: number
  total: number
  maxReached: number
  onStepClick: (step: number) => void
  disabled?: boolean
}

/** Horizontal progress bar with step counter (all screens). */
export function FormProgressBar({ step, total }: Pick<FormProgressProps, 'step' | 'total'>) {
  const percent = ((step + 1) / total) * 100
  return (
    <div>
      <div className="flex items-center justify-between text-xs font-medium">
        <span className="text-electric">
          Step {step + 1} of {total}
        </span>
        <span className="text-muted-foreground">{FORM_STEPS[step].title}</span>
      </div>
      <div
        className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-white/[0.07]"
        role="progressbar"
        aria-valuemin={1}
        aria-valuemax={total}
        aria-valuenow={step + 1}
        aria-label={`Step ${step + 1} of ${total}`}
      >
        <motion.div
          className="relative h-full rounded-full bg-gradient-to-r from-electric to-violet-brand"
          initial={false}
          animate={{ width: `${percent}%` }}
          transition={{ type: 'spring', stiffness: 120, damping: 20 }}
        >
          <span className="absolute inset-y-0 right-0 w-8 bg-gradient-to-r from-transparent to-white/50 blur-[2px]" />
        </motion.div>
      </div>
    </div>
  )
}

/** Vertical step list (desktop sidebar). Visited steps are clickable. */
export function FormStepList({ step, maxReached, onStepClick, disabled }: Omit<FormProgressProps, 'total'>) {
  return (
    <ol className="relative space-y-1">
      {FORM_STEPS.map((s, i) => {
        const done = i < step
        const current = i === step
        const clickable = !disabled && i <= maxReached && !current
        return (
          <li key={s.title} className="relative">
            {i < FORM_STEPS.length - 1 && (
              <span className="absolute top-11 left-[1.375rem] h-[calc(100%-1.75rem)] w-px bg-white/10" aria-hidden="true">
                <motion.span
                  className="block w-full origin-top bg-gradient-to-b from-electric to-violet-brand"
                  initial={false}
                  animate={{ scaleY: done ? 1 : 0 }}
                  style={{ height: '100%' }}
                  transition={{ duration: 0.5, ease: 'easeOut' }}
                />
              </span>
            )}
            <button
              type="button"
              disabled={!clickable}
              onClick={() => onStepClick(i)}
              aria-current={current ? 'step' : undefined}
              className={cn(
                'flex w-full items-center gap-3 rounded-xl p-2 text-left transition-colors',
                clickable && 'hover:bg-white/[0.05]',
                !clickable && !current && 'cursor-default',
              )}
            >
              <span
                className={cn(
                  'relative grid size-7 shrink-0 place-items-center rounded-full text-xs font-bold transition-all duration-300',
                  done && 'bg-gradient-to-br from-electric to-violet-brand text-slate-ink',
                  current && 'bg-white text-navy shadow-[0_0_0_4px_rgba(241,210,4,0.35)]',
                  !done && !current && 'bg-white/[0.06] text-muted-foreground ring-1 ring-white/10',
                )}
              >
                {done ? <Check className="size-3.5" strokeWidth={3} /> : i + 1}
              </span>
              <span>
                <span className={cn('block text-sm font-semibold', current || done ? 'text-white' : 'text-muted-foreground')}>
                  {s.title}
                </span>
                <span className="block text-xs text-muted-foreground/80">{i === 3 ? 'Optional' : `Step ${i + 1}`}</span>
              </span>
            </button>
          </li>
        )
      })}
    </ol>
  )
}
