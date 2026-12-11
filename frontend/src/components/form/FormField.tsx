import { AlertCircle } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import type { ReactNode } from 'react'
import { Label } from '@/components/ui/label'
import { cn } from '@/lib/utils'

interface FormFieldProps {
  id: string
  label: string
  required?: boolean
  error?: string
  hint?: ReactNode
  className?: string
  children: ReactNode
  /** Render the label as a plain heading (for groups such as cards) instead of <label for>. */
  asGroup?: boolean
}

export const errorId = (id: string) => `${id}-error`
export const hintId = (id: string) => `${id}-hint`

export function FormField({ id, label, required, error, hint, className, children, asGroup }: FormFieldProps) {
  const labelContent = (
    <>
      {label}
      {required ? (
        <span className="text-electric" aria-hidden="true">
          *
        </span>
      ) : (
        <span className="text-xs font-normal text-muted-foreground">(optional)</span>
      )}
    </>
  )

  return (
    <div className={cn('flex flex-col gap-2', className)}>
      {asGroup ? (
        <span id={`${id}-label`} className="flex items-center gap-1.5 text-sm font-medium text-foreground/90">
          {labelContent}
        </span>
      ) : (
        <Label htmlFor={id}>{labelContent}</Label>
      )}
      {children}
      <AnimatePresence initial={false} mode="wait">
        {error ? (
          <motion.p
            key={error}
            id={errorId(id)}
            role="alert"
            initial={{ opacity: 0, y: -6, height: 0 }}
            animate={{ opacity: 1, y: 0, height: 'auto' }}
            exit={{ opacity: 0, y: -4, height: 0 }}
            transition={{ duration: 0.22 }}
            className="flex items-start gap-1.5 text-[13px] text-rose-300"
          >
            <AlertCircle className="mt-0.5 size-3.5 shrink-0" />
            {error}
          </motion.p>
        ) : hint ? (
          <motion.p
            key="hint"
            id={hintId(id)}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="text-[13px] text-muted-foreground"
          >
            {hint}
          </motion.p>
        ) : null}
      </AnimatePresence>
    </div>
  )
}

/** aria props for an input inside a FormField. */
export function fieldAria(id: string, error?: string, hasHint = false) {
  return {
    id,
    'aria-invalid': error ? true : undefined,
    'aria-describedby': error ? errorId(id) : hasHint ? hintId(id) : undefined,
  } as const
}
