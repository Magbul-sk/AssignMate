import { motion } from 'motion/react'
import { SectionHeading } from '@/components/common/SectionHeading'
import { SUPPORT_OPTIONS } from '@/data/content'

const EASE = [0.22, 1, 0.36, 1] as const
// Illdy cycles its three accents through the service icons.
const ICON_STYLES = [
  'bg-coral/15 text-[#d9603d] dark:text-coral',
  'bg-sun/25 text-[#8a7600] dark:bg-sun/15 dark:text-sun',
  'bg-plum/15 text-plum dark:bg-plum/30 dark:text-[#c9b2e3]',
] as const

/** Styled after Illdy's "Services": centred icon, title and text in a light-grey band. */
export function ServicesSection() {
  return (
    <section id="services" className="bg-mist py-20 md:py-28">
      <div className="mx-auto max-w-6xl px-5 sm:px-6">
        <SectionHeading
          title="Services"
          description="Academic guidance, tutoring, research support and proofreading – tailored to your subject and level. You stay in control of your own assessed work."
        />

        <ul className="mt-14 grid gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
          {SUPPORT_OPTIONS.map((option, i) => {
            const Icon = option.icon
            return (
              <motion.li
                key={option.value}
                initial={{ opacity: 0, y: 26 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-60px' }}
                transition={{ duration: 0.6, ease: EASE, delay: (i % 3) * 0.08 }}
                className="group text-center"
              >
                <span
                  className={`mx-auto grid size-16 place-items-center rounded-full transition-transform duration-300 group-hover:-translate-y-1 group-hover:scale-105 ${ICON_STYLES[i % ICON_STYLES.length]}`}
                >
                  <Icon className="size-7" aria-hidden="true" />
                </span>
                <h3 className="mt-5 text-lg font-semibold">{option.label}</h3>
                <p className="mx-auto mt-2 max-w-xs leading-relaxed">{option.description}</p>
              </motion.li>
            )
          })}
        </ul>
      </div>
    </section>
  )
}
