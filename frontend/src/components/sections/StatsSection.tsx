import { motion, useInView } from 'motion/react'
import { useRef } from 'react'
import { AnimatedNumber } from '@/components/common/AnimatedNumber'
import { useStats } from '@/context/StatsContext'
import { SUPPORT_OPTIONS } from '@/data/content'

const SUPPORT_SERVICES = SUPPORT_OPTIONS.filter((o) => o.value !== 'other').length

/**
 * Illdy's yellow counter strip. "Students helped" and "Requests received" come live from the backend
 * (counted from the saved requests), refresh every minute and straight after a submission.
 */
export function StatsSection() {
  const { stats } = useStats()
  const ref = useRef<HTMLElement>(null)
  const inView = useInView(ref, { once: true, margin: '-80px' })

  const items = [
    { label: 'Students helped', value: stats?.students_helped ?? null },
    { label: 'Requests received', value: stats?.requests_received ?? null },
    { label: 'Support services', value: SUPPORT_SERVICES },
  ]

  return (
    <section ref={ref} id="stats" aria-label="AssignMate in numbers" className="relative isolate overflow-hidden text-slate-ink">
      <div aria-hidden="true" className="absolute inset-0 -z-10">
        <img src="/media/assignmate-bg-poster.jpg" alt="" className="h-full w-full object-cover" loading="lazy" />
        <div className="absolute inset-0 bg-sun/90" />
      </div>

      <ul className="mx-auto grid max-w-6xl divide-y divide-slate-ink/15 px-5 py-10 sm:grid-cols-3 sm:divide-x sm:divide-y-0 sm:px-6 md:py-16">
        {items.map((item, i) => (
          <motion.li
            key={item.label}
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: '-60px' }}
            transition={{ duration: 0.6, delay: i * 0.1 }}
            className="flex flex-col items-center py-6 text-center sm:py-2"
          >
            <span className="font-display text-5xl leading-none font-bold md:text-6xl">
              {item.value === null ? (
                <span aria-label="not available yet">–</span>
              ) : (
                <AnimatedNumber value={inView ? item.value : 0} duration={1600} />
              )}
            </span>
            <span className="mt-3 font-display text-sm font-semibold tracking-[0.18em] uppercase md:text-base">
              {item.label}
            </span>
          </motion.li>
        ))}
      </ul>
    </section>
  )
}
