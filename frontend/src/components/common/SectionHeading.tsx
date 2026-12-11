import { motion } from 'motion/react'
import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

interface SectionHeadingProps {
  title: ReactNode
  description?: ReactNode
  /** Light text for dark / photo sections. */
  onDark?: boolean
  className?: string
  /** id for the heading element, e.g. for aria-labelledby */
  id?: string
}

/** Illdy-style section header: a big centred Poppins title, a short yellow rule and a muted line of text. */
export function SectionHeading({ title, description, onDark = false, className, id }: SectionHeadingProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-80px' }}
      transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
      className={cn('mx-auto max-w-2xl text-center', className)}
    >
      <h2
        id={id}
        className={cn('text-3xl leading-tight font-bold sm:text-4xl md:text-[2.6rem]', onDark ? 'text-white' : 'text-heading')}
      >
        {title}
      </h2>
      <span aria-hidden="true" className="mx-auto mt-4 block h-1 w-14 rounded-full bg-sun" />
      {description && (
        <p className={cn('mt-5 text-base leading-relaxed md:text-lg', onDark ? 'text-white/75' : 'text-muted-foreground')}>
          {description}
        </p>
      )}
    </motion.div>
  )
}
