import { animate } from 'animejs'
import { useReducedMotion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'

interface AnimatedNumberProps {
  value: number
  duration?: number
  format?: (n: number) => string
  className?: string
}

/** Smoothly counts between values using Anime.js (instant when reduced motion is preferred). */
export function AnimatedNumber({ value, duration = 700, format = (n) => String(n), className }: AnimatedNumberProps) {
  const reduceMotion = useReducedMotion()
  const [display, setDisplay] = useState(value)
  const current = useRef({ n: value })

  useEffect(() => {
    if (reduceMotion) {
      current.current.n = value
      setDisplay(value)
      return
    }
    const animation = animate(current.current, {
      n: value,
      duration,
      ease: 'outExpo',
      onUpdate: () => setDisplay(Math.round(current.current.n)),
    })
    return () => {
      animation.pause()
    }
  }, [value, duration, reduceMotion])

  return (
    <span className={className} aria-live="polite">
      {format(display)}
    </span>
  )
}
