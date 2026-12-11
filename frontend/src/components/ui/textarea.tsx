import * as React from 'react'
import { cn } from '@/lib/utils'

function Textarea({ className, ...props }: React.ComponentProps<'textarea'>) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        'min-h-28 w-full resize-y rounded-xl border border-input bg-white/[0.035] px-4 py-3 text-[15px] leading-relaxed text-foreground transition-[border-color,box-shadow,background-color] duration-200 outline-none placeholder:text-muted-foreground/60',
        'hover:border-white/20 focus-visible:border-electric/70 focus-visible:bg-white/[0.06] focus-visible:ring-4 focus-visible:ring-electric/15',
        'aria-invalid:border-destructive/70 aria-invalid:ring-4 aria-invalid:ring-destructive/10',
        className,
      )}
      {...props}
    />
  )
}

export { Textarea }
