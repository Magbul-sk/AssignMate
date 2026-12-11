import { Slot } from '@radix-ui/react-slot'
import { cva, type VariantProps } from 'class-variance-authority'
import * as React from 'react'
import { cn } from '@/lib/utils'

const buttonVariants = cva(
  "relative inline-flex shrink-0 items-center justify-center gap-2 overflow-hidden whitespace-nowrap rounded-md font-sans text-sm font-bold transition-all duration-200 outline-none select-none disabled:pointer-events-none disabled:opacity-50 focus-visible:ring-[3px] focus-visible:ring-ring/60 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        // Illdy's yellow button. Dark ink text: white on this yellow would be unreadable.
        default:
          'bg-sun text-slate-ink shadow-[0_10px_24px_-12px_rgba(241,210,4,0.9)] hover:bg-[#e3c600] hover:shadow-[0_14px_30px_-12px_rgba(241,210,4,1)] active:scale-[0.98]',
        // Outlined in the surrounding text colour (white on the hero, grey on white sections).
        outline: 'border-2 border-current bg-transparent text-current hover:bg-current/10 active:scale-[0.98]',
        secondary: 'bg-secondary text-secondary-foreground hover:bg-foreground/10',
        ghost: 'text-muted-foreground hover:bg-foreground/[0.06] hover:text-foreground',
        link: 'text-foreground underline-offset-4 hover:underline',
        whatsapp:
          'bg-[#22c55e] text-white shadow-[0_8px_30px_-10px_rgba(34,197,94,0.7)] hover:bg-[#1fb257] active:scale-[0.98]',
      },
      size: {
        default: 'h-11 px-5',
        sm: 'h-9 rounded-lg px-3.5 text-[13px]',
        lg: 'h-13 px-7 text-[15px]',
        icon: 'size-10',
      },
    },
    defaultVariants: { variant: 'default', size: 'default' },
  },
)

export interface ButtonProps
  extends React.ComponentProps<'button'>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean
}

function Button({ className, variant, size, asChild = false, ...props }: ButtonProps) {
  const Comp = asChild ? Slot : 'button'
  return <Comp data-slot="button" className={cn(buttonVariants({ variant, size, className }))} {...props} />
}

// eslint-disable-next-line react-refresh/only-export-components
export { Button, buttonVariants }
