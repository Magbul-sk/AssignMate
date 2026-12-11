import { motion, useReducedMotion } from 'motion/react'
import { SectionHeading } from '@/components/common/SectionHeading'
import { HOW_IT_WORKS } from '@/data/content'

const EASE = [0.22, 1, 0.36, 1] as const

/** Illdy's three accent colours. Tag text is chosen per colour so it stays readable. */
const ACCENTS = [
  { bar: 'bg-coral', tag: 'bg-coral text-slate-ink', icon: 'text-coral' },
  { bar: 'bg-sun', tag: 'bg-sun text-slate-ink', icon: 'text-[#c9ae00] dark:text-sun' },
  { bar: 'bg-plum', tag: 'bg-plum text-white', icon: 'text-plum dark:text-[#b79ad6]' },
] as const

/** Styled after Illdy's "About" block: each step is a progress bar with a coloured tag, then an icon, title and text. */
export function HowItWorks() {
  const reduceMotion = useReducedMotion()

  return (
    <section id="how-it-works" className="bg-surface py-20 md:py-28">
      <div className="mx-auto max-w-6xl px-5 sm:px-6">
        <SectionHeading
          title="How It Works"
          description="A clear, friendly process designed around you. No accounts, no online payments – just tell us what you need and we’ll take it from there."
        />

        <ol className="mt-14 grid gap-12 md:mt-20 md:grid-cols-3 md:gap-8">
          {HOW_IT_WORKS.map((step, i) => {
            const Icon = step.icon
            const accent = ACCENTS[i % ACCENTS.length]
            const progress = Math.round(((i + 1) / HOW_IT_WORKS.length) * 100)
            return (
              <motion.li
                key={step.number}
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-60px' }}
                transition={{ duration: 0.7, ease: EASE, delay: i * 0.12 }}
              >
                {/* progress bar with a moving "Step n" tag, like Illdy's skill bars */}
                <div className="relative pt-9" aria-hidden="true">
                  <div className="h-1.5 rounded-full bg-track">
                    <motion.div
                      className={`relative h-full rounded-full ${accent.bar}`}
                      initial={{ width: reduceMotion ? `${progress}%` : '0%' }}
                      whileInView={{ width: `${progress}%` }}
                      viewport={{ once: true, margin: '-60px' }}
                      transition={{ duration: 1.4, ease: EASE, delay: 0.2 + i * 0.15 }}
                    >
                      {/* centred over the bar's end, except at 100% where it is right-aligned so it never sticks out */}
                      <span
                        className={`absolute right-0 bottom-3 rounded px-2.5 py-1 text-xs font-bold whitespace-nowrap ${accent.tag} ${progress < 100 ? 'translate-x-1/2' : ''}`}
                      >
                        Step {i + 1}
                        <span
                          className={`absolute top-full size-2 -translate-y-1 rotate-45 ${accent.bar} ${progress < 100 ? 'left-1/2 -translate-x-1/2' : 'right-1'}`}
                        />
                      </span>
                      <span
                        className={`absolute top-1/2 right-0 size-3.5 -translate-y-1/2 rounded-full border-2 border-surface ${accent.bar} ${progress < 100 ? 'translate-x-1/2' : ''}`}
                      />
                    </motion.div>
                  </div>
                </div>

                <h3 className="mt-7 flex items-center gap-3 text-xl font-semibold">
                  <Icon className={`size-6 shrink-0 ${accent.icon}`} aria-hidden="true" />
                  {step.title}
                </h3>
                <p className="mt-3 leading-relaxed">{step.description}</p>
              </motion.li>
            )
          })}
        </ol>
      </div>
    </section>
  )
}
