import * as React from 'react'
import { cn } from '@/lib/utils'

function Input({ className, type, ...props }: React.ComponentProps<'input'>) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        'h-12 w-full min-w-0 rounded-xl border border-input bg-white/[0.035] px-4 text-[15px] text-foreground shadow-[inset_0_1px_0_rgba(255,255,255,0.03)] transition-[border-color,box-shadow,background-color] duration-200 outline-none placeholder:text-muted-foreground/60',
        'hover:border-white/20 focus-visible:border-electric/70 focus-visible:bg-white/[0.06] focus-visible:ring-4 focus-visible:ring-electric/15',
        'aria-invalid:border-destructive/70 aria-invalid:ring-4 aria-invalid:ring-destructive/10',
        'disabled:cursor-not-allowed disabled:opacity-50',
        className,
      )}
      {...props}
    />
  )
}

export { Input }
