import { Check, type LucideIcon } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { cn } from '@/lib/utils'

interface SelectionCardProps {
  selected: boolean
  onToggle: () => void
  title: string
  description?: string
  icon?: LucideIcon
  role: 'checkbox' | 'radio'
  invalid?: boolean
  compact?: boolean
}

export function SelectionCard({ selected, onToggle, title, description, icon: Icon, role, invalid, compact }: SelectionCardProps) {
  return (
    <motion.button
      type="button"
      role={role}
      aria-checked={selected}
      onClick={onToggle}
      whileTap={{ scale: 0.97 }}
      className={cn(
        'group relative flex w-full items-start gap-3 overflow-hidden rounded-2xl p-4 text-left ring-1 transition-[background-color,box-shadow] duration-300 outline-none focus-visible:ring-2 focus-visible:ring-electric',
        compact && 'items-center py-3.5',
        selected
          ? 'bg-gradient-to-br from-electric/[0.16] to-violet-brand/[0.10] shadow-[0_10px_30px_-14px_rgba(241,210,4,0.6)] ring-electric/60'
          : 'bg-white/[0.03] ring-white/[0.08] hover:bg-white/[0.06] hover:ring-white/20',
        invalid && !selected && 'ring-rose-400/40',
      )}
    >
      {Icon && (
        <span
          className={cn(
            'grid size-10 shrink-0 place-items-center rounded-xl ring-1 transition-colors duration-300',
            selected ? 'bg-electric text-slate-ink ring-transparent' : 'bg-white/[0.05] text-electric ring-white/10 group-hover:text-white',
          )}
        >
          <Icon className="size-[18px]" />
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-semibold text-white">{title}</span>
        {description && <span className="mt-0.5 block text-[13px] leading-snug text-muted-foreground">{description}</span>}
      </span>
      <span
        className={cn(
          'grid size-5 shrink-0 place-items-center border transition-colors duration-200',
          role === 'radio' ? 'rounded-full' : 'rounded-md',
          selected ? 'border-transparent bg-electric' : 'border-white/25',
        )}
        aria-hidden="true"
      >
        <AnimatePresence>
          {selected && (
            <motion.span
              initial={{ scale: 0, rotate: -45 }}
              animate={{ scale: 1, rotate: 0 }}
              exit={{ scale: 0 }}
              transition={{ type: 'spring', stiffness: 500, damping: 25 }}
            >
              <Check className="size-3.5 text-slate-ink" strokeWidth={3} />
            </motion.span>
          )}
        </AnimatePresence>
      </span>
    </motion.button>
  )
}
