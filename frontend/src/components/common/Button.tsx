import { motion, useMotionValue, useReducedMotion, useSpring } from 'motion/react'
import { cloneElement, isValidElement, type ReactNode, useRef } from 'react'
import { Button as UIButton, type ButtonProps } from '@/components/ui/button'
import { cn } from '@/lib/utils'

interface AnimatedButtonProps extends ButtonProps {
  children: ReactNode
  /** Subtle magnetic pull towards the cursor. */
  magnetic?: boolean
  /** Animated light sweep across the button. */
  shimmer?: boolean
  /** Classes for the outer (magnetic) wrapper, e.g. "w-full sm:w-auto" for full-width buttons on phones. */
  wrapperClassName?: string
}

/**
 * Brand button built on the shadcn/ui Button with a magnetic hover, shimmer sweep and press feedback.
 */
export function Button({
  children,
  magnetic = false,
  shimmer = false,
  className,
  wrapperClassName,
  ...props
}: AnimatedButtonProps) {
  const ref = useRef<HTMLSpanElement>(null)
  const reduceMotion = useReducedMotion()
  const x = useSpring(useMotionValue(0), { stiffness: 220, damping: 16, mass: 0.4 })
  const y = useSpring(useMotionValue(0), { stiffness: 220, damping: 16, mass: 0.4 })

  const onMove = (event: React.PointerEvent) => {
    if (!magnetic || reduceMotion || event.pointerType !== 'mouse' || !ref.current) return
    const rect = ref.current.getBoundingClientRect()
    x.set((event.clientX - rect.left - rect.width / 2) * 0.18)
    y.set((event.clientY - rect.top - rect.height / 2) * 0.25)
  }
  const onLeave = () => {
    x.set(0)
    y.set(0)
  }

  const decorate = (content: ReactNode) => (
    <>
      {shimmer && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 w-1/3 -skew-x-12 animate-shimmer bg-gradient-to-r from-transparent via-white/25 to-transparent"
        />
      )}
      <span className="relative z-10 inline-flex items-center gap-2">{content}</span>
    </>
  )

  // With asChild, Radix Slot needs exactly one element child: inject the decoration into it.
  const content =
    props.asChild && isValidElement<{ children?: ReactNode }>(children)
      ? cloneElement(children, undefined, decorate(children.props.children))
      : decorate(children)

  return (
    <motion.span
      ref={ref}
      style={{ x, y }}
      onPointerMove={onMove}
      onPointerLeave={onLeave}
      className={cn('inline-flex', wrapperClassName)}
    >
      <UIButton className={cn('group', className)} {...props}>
        {content}
      </UIButton>
    </motion.span>
  )
}
