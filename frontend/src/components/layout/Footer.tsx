import { CalendarDays, Mail, MessageCircle, UserRound } from 'lucide-react'
import { motion } from 'motion/react'
import type { ComponentType, ReactNode, SVGProps } from 'react'
import founderPhoto from '@/assets/footer/founder.webp'
import { Logo } from '@/components/common/Logo'
import { useConfig } from '@/context/ConfigContext'
import { SITE_OWNER } from '@/data/content'

type IconProps = SVGProps<SVGSVGElement>

function LinkedInIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" {...props}>
      <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 1 1 0-4.125 2.062 2.062 0 0 1 0 4.125zM7.119 20.452H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z" />
    </svg>
  )
}

function GitHubIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" {...props}>
      <path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12" />
    </svg>
  )
}

const SOCIAL_LINKS: { label: string; href: string; icon: ComponentType<IconProps> }[] = [
  { label: 'LinkedIn', href: SITE_OWNER.linkedin, icon: LinkedInIcon },
  { label: 'GitHub', href: SITE_OWNER.github, icon: GitHubIcon },
]

const EASE = [0.22, 1, 0.36, 1] as const

function Detail({ icon: Icon, label, children }: { icon: ComponentType<{ className?: string }>; label: string; children: ReactNode }) {
  return (
    <div className="flex items-start gap-3">
      <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-white/[0.07] ring-1 ring-white/10">
        <Icon className="size-4 text-electric" aria-hidden="true" />
      </span>
      <div className="min-w-0">
        <dt className="text-xs tracking-wide text-white/60 uppercase">{label}</dt>
        <dd className="mt-0.5 font-semibold break-all text-white">{children}</dd>
      </div>
    </div>
  )
}

/**
 * Photo footer: the founder's portrait fills the footer, and the founder details sit
 * on the right-hand side of the image (below the face on small screens).
 */
export function Footer() {
  const { config } = useConfig()
  const year = new Date().getFullYear()
  const email = config.contact_email ?? SITE_OWNER.email

  return (
    // Illdy's charcoal footer in light mode; in dark mode it takes the page's own background, so there is no seam.
    // The photo fades into whichever colour that is (--background).
    <footer className="site-footer theme-dark relative isolate overflow-hidden bg-background">
      {/* the photo – in normal flow on phones (so the face is never cropped away), a full background from md up */}
      <div className="relative md:absolute md:inset-0 md:-z-10">
        <img
          src={founderPhoto}
          alt={`${SITE_OWNER.founder}, founder of AssignMate`}
          width={1600}
          height={655}
          loading="lazy"
          decoding="async"
          // Dulled: dimmer, softer and less colourful, so it sits back behind the details instead of shouting.
          className="block aspect-[4/3] w-full object-cover object-[32%_center] opacity-55 brightness-[0.8] contrast-[0.9] saturate-[0.45] sm:aspect-[16/9] md:aspect-auto md:h-full md:object-center"
        />
        {/* blend the photo into the charcoal background on every side: a soft vignette plus edge fades */}
        <div
          aria-hidden="true"
          className="absolute inset-0"
          style={{ background: 'radial-gradient(ellipse 75% 85% at 35% 50%, transparent 35%, var(--background) 100%)' }}
        />
        <div aria-hidden="true" className="absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-background to-transparent md:h-36" />
        <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-background to-transparent md:h-36" />
        <div aria-hidden="true" className="absolute inset-y-0 left-0 hidden w-40 bg-gradient-to-r from-background to-transparent md:block" />
        {/* desktop: darken the right half so the details card stays readable */}
        <div
          aria-hidden="true"
          className="absolute inset-y-0 right-0 hidden w-2/3 bg-gradient-to-r from-transparent via-background/50 to-background md:block"
        />
      </div>

      <div className="relative mx-auto -mt-20 flex max-w-6xl flex-col px-5 pb-6 sm:-mt-28 sm:px-6 md:mt-0 md:min-h-[560px] md:pt-24 lg:min-h-[600px]">
        <div className="flex justify-center md:flex-1 md:items-center md:justify-end">
          <motion.div
            initial={{ opacity: 0, x: 40 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true, margin: '-80px' }}
            transition={{ duration: 0.8, ease: EASE }}
            className="glass-strong w-full max-w-sm rounded-3xl p-6 shadow-[0_30px_80px_-20px_rgba(0,0,0,0.8)] sm:p-7"
          >
            <a href="#home" aria-label="AssignMate home" className="inline-block">
              <Logo />
            </a>
            <p className="mt-3 text-sm leading-relaxed text-white/70">Your Academic Support Partner.</p>

            <dl className="mt-6 space-y-4 text-sm">
              <Detail icon={UserRound} label="Founder">
                {SITE_OWNER.founder}
              </Detail>
              <Detail icon={CalendarDays} label="Established">
                {SITE_OWNER.established}
              </Detail>
              <Detail icon={Mail} label="Email">
                <a href={`mailto:${email}`} className="transition-colors hover:text-electric">
                  {email}
                </a>
              </Detail>
              {config.whatsapp_number && (
                <Detail icon={MessageCircle} label="WhatsApp">
                  <a
                    href={`https://wa.me/${config.whatsapp_number}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="transition-colors hover:text-electric"
                  >
                    +{config.whatsapp_number}
                  </a>
                </Detail>
              )}
            </dl>

            <ul className="mt-6 flex gap-3">
              {SOCIAL_LINKS.map(({ label, href, icon: Icon }) => (
                <li key={label}>
                  <a
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`${SITE_OWNER.founder} on ${label} (opens in a new tab)`}
                    className="flex h-10 items-center gap-2 rounded-xl border border-white/10 bg-white/[0.06] px-3.5 text-sm font-medium text-white/80 transition-all duration-300 hover:-translate-y-0.5 hover:border-electric/50 hover:bg-electric/20 hover:text-white focus-visible:ring-4 focus-visible:ring-electric/40 focus-visible:outline-none"
                  >
                    <Icon className="size-4" />
                    {label}
                  </a>
                </li>
              ))}
            </ul>
          </motion.div>
        </div>

        <div className="mt-10 flex flex-col gap-1.5 text-xs text-white/60 md:flex-row md:items-end md:justify-between">
          <p>© {year} AssignMate · Est. {SITE_OWNER.established}</p>
          <p className="max-w-md md:text-right">
            AssignMate provides academic guidance and support. Students remain responsible for their own assessed
            academic work.
          </p>
        </div>
      </div>
    </footer>
  )
}
