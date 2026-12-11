import { ArrowRight, Mail, MessageCircle } from 'lucide-react'
import { motion } from 'motion/react'
import { Button } from '@/components/common/Button'
import { SectionHeading } from '@/components/common/SectionHeading'
import { useConfig } from '@/context/ConfigContext'
import { SITE_OWNER } from '@/data/content'
import { cn } from '@/lib/utils'

const EASE = [0.22, 1, 0.36, 1] as const

/** Styled after Illdy's "Contact us": coloured labels beside the details, then a yellow call to action. */
export function ContactSection() {
  const { config } = useConfig()
  const whatsapp = config.whatsapp_number
  // The founder's inbox is the public contact address unless the backend overrides it.
  const email = config.contact_email ?? SITE_OWNER.email
  const whatsappHref = whatsapp
    ? `https://wa.me/${whatsapp}?text=${encodeURIComponent('Hi AssignMate, I have a question about academic support.')}`
    : undefined

  // Only channels that are actually configured – never placeholder contact details.
  const channels = [
    { key: 'email', label: 'Email', icon: Mail, value: email, href: email ? `mailto:${email}` : undefined, external: false },
    { key: 'whatsapp', label: 'WhatsApp', icon: MessageCircle, value: whatsapp ? `+${whatsapp}` : null, href: whatsappHref, external: true },
  ].filter((c) => c.value)

  return (
    <section id="contact" className="bg-surface py-20 md:py-28">
      <div className="mx-auto max-w-6xl px-5 sm:px-6">
        <SectionHeading
          title="Contact Us"
          description={
            whatsapp
              ? 'Questions? Reach out on WhatsApp or by email – or submit a request and we’ll contact you.'
              : 'Questions? Drop us an email – or submit a request and we’ll contact you.'
          }
        />

        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-60px' }}
          transition={{ duration: 0.7, ease: EASE }}
          className="mx-auto mt-12 max-w-4xl"
        >
          <dl className={cn('grid gap-6 border-y border-border py-8', channels.length > 1 && 'md:grid-cols-2')}>
            {channels.map((channel) => {
              const Icon = channel.icon
              return (
                <div key={channel.key} className="flex items-start gap-4 md:justify-center">
                  <span className="grid size-12 shrink-0 place-items-center rounded-full bg-sun/25 text-[#8a7600] dark:bg-sun/15 dark:text-sun">
                    <Icon className="size-5" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <dt className="font-display text-sm font-semibold tracking-[0.14em] text-[#d9603d] uppercase dark:text-coral">
                      {channel.label}
                    </dt>
                    <dd className="mt-1 text-lg font-bold break-all text-heading">
                      <a
                        href={channel.href}
                        {...(channel.external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
                        className="underline-offset-4 transition-colors hover:text-foreground hover:underline focus-visible:underline"
                      >
                        {channel.value}
                      </a>
                    </dd>
                  </div>
                </div>
              )
            })}
          </dl>

          <div className="mt-10 flex flex-col items-center gap-4 text-center sm:flex-row sm:justify-between sm:text-left">
            <p className="max-w-md">
              The fastest way to get started is the request form – you’ll get your reference number and an estimate
              straight away.
            </p>
            <Button size="lg" asChild magnetic wrapperClassName="w-full sm:w-auto" className="w-full sm:w-auto">
              <a href="#request">
                Submit Your Request <ArrowRight className="transition-transform group-hover:translate-x-1" />
              </a>
            </Button>
          </div>
        </motion.div>
      </div>
    </section>
  )
}
