import { motion } from 'motion/react'
import { SectionHeading } from '@/components/common/SectionHeading'
import { MultiStepForm } from '@/components/form/MultiStepForm'

/** The request form, on a dark slate band (like Illdy's "Latest News" section). */
export function RequestSection() {
  return (
    <section id="request" className="theme-dark relative bg-slate-ink py-20 md:py-28">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <SectionHeading
          onDark
          title={
            <>
              Submit Your Request<span className="text-sun">.</span>
            </>
          }
          description="Five short steps – it takes about 3 minutes. You’ll see your estimated price instantly, and we’ll get in touch to discuss the details."
        />
        <motion.div
          initial={{ opacity: 0, y: 40 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-100px' }}
          transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
          className="mt-12 md:mt-14"
        >
          <MultiStepForm />
        </motion.div>
      </div>
    </section>
  )
}
