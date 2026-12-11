import { ArrowRight, Menu, Moon, Sun, X } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useState } from 'react'
import { Button } from '@/components/common/Button'
import { Logo } from '@/components/common/Logo'
import { NAV_LINKS } from '@/data/content'
import { useTheme } from '@/hooks/useTheme'
import { cn } from '@/lib/utils'

function useActiveSection(ids: string[]) {
  const [active, setActive] = useState(ids[0])
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => b.intersectionRatio - a.intersectionRatio)
        if (visible[0]) setActive(visible[0].target.id)
      },
      { rootMargin: '-45% 0px -50% 0px', threshold: [0, 0.25, 0.5, 1] },
    )
    ids.forEach((id) => {
      const el = document.getElementById(id)
      if (el) observer.observe(el)
    })
    return () => observer.disconnect()
  }, [ids])
  return active
}

// Observe every section (not only nav targets) so no link stays highlighted on the form or the counter.
const SECTION_IDS = ['home', 'how-it-works', 'services', 'request', 'stats', 'contact']

/**
 * Illdy-style bar: transparent with white links over the photo hero, then a solid white bar with
 * dark links once the page scrolls.
 */
export function Navbar() {
  const [scrolled, setScrolled] = useState(false)
  const [open, setOpen] = useState(false)
  const active = useActiveSection(SECTION_IDS)
  const { theme, toggle: toggleTheme } = useTheme()
  const isDark = theme === 'dark'
  const solid = scrolled || open

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : ''
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  // Close the phone menu if the screen is widened past the breakpoint.
  useEffect(() => {
    const query = window.matchMedia('(min-width: 1024px)')
    const onChange = () => query.matches && setOpen(false)
    query.addEventListener('change', onChange)
    return () => query.removeEventListener('change', onChange)
  }, [])

  return (
    <header
      className={cn(
        'fixed inset-x-0 top-0 z-50 transition-[background-color,box-shadow,color] duration-300',
        solid ? 'bg-surface text-heading shadow-[0_6px_24px_-12px_rgba(0,0,0,0.25)] dark:border-b dark:border-border' : 'bg-transparent text-white',
      )}
    >
      <motion.nav
        initial={{ y: -30, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
        aria-label="Main"
        className={cn(
          'mx-auto flex max-w-6xl items-center justify-between px-5 transition-[height] duration-300 sm:px-6',
          solid ? 'h-16' : 'h-20',
        )}
      >
        <a href="#home" aria-label="AssignMate home" onClick={() => setOpen(false)}>
          <Logo />
        </a>

        <ul className="hidden items-center gap-1 lg:flex">
          {NAV_LINKS.map((link) => {
            const isActive = active === link.href.slice(1)
            return (
              <li key={link.href}>
                <a
                  href={link.href}
                  aria-current={isActive ? 'true' : undefined}
                  className={cn(
                    'relative block px-3 py-2 text-[15px] font-bold whitespace-nowrap transition-opacity xl:px-4',
                    isActive ? 'opacity-100' : 'opacity-80 hover:opacity-100',
                  )}
                >
                  {link.label}
                  {isActive && (
                    <motion.span
                      layoutId="nav-underline"
                      className="absolute inset-x-3 -bottom-0.5 h-[3px] rounded-full bg-sun xl:inset-x-4"
                      transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                    />
                  )}
                </a>
              </li>
            )
          })}
        </ul>

        <div className="flex items-center gap-1.5 sm:gap-2">
          {/* light / dark switch - on every screen size */}
          <button
            type="button"
            onClick={toggleTheme}
            className="grid size-11 place-items-center rounded-md transition-colors hover:bg-current/10 focus-visible:ring-[3px] focus-visible:ring-ring/60 focus-visible:outline-none"
            aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            title={isDark ? 'Light mode' : 'Dark mode'}
          >
            <AnimatePresence mode="wait" initial={false}>
              <motion.span
                key={theme}
                initial={{ rotate: -90, scale: 0.6, opacity: 0 }}
                animate={{ rotate: 0, scale: 1, opacity: 1 }}
                exit={{ rotate: 90, scale: 0.6, opacity: 0 }}
                transition={{ duration: 0.2 }}
              >
                {isDark ? <Sun className="size-5" /> : <Moon className="size-5" />}
              </motion.span>
            </AnimatePresence>
          </button>
          <div className="hidden lg:block">
            <Button size="sm" asChild magnetic>
              <a href="#request">
                Get Started <ArrowRight className="transition-transform group-hover:translate-x-0.5" />
              </a>
            </Button>
          </div>
          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            className="grid size-11 place-items-center rounded-md hover:bg-current/10 lg:hidden"
            aria-label={open ? 'Close menu' : 'Open menu'}
            aria-expanded={open}
            aria-controls="mobile-menu"
          >
            <AnimatePresence mode="wait" initial={false}>
              <motion.span
                key={open ? 'close' : 'open'}
                initial={{ rotate: -90, opacity: 0 }}
                animate={{ rotate: 0, opacity: 1 }}
                exit={{ rotate: 90, opacity: 0 }}
                transition={{ duration: 0.18 }}
              >
                {open ? <X className="size-6" /> : <Menu className="size-6" />}
              </motion.span>
            </AnimatePresence>
          </button>
        </div>
      </motion.nav>

      <AnimatePresence>
        {open && (
          <motion.div
            id="mobile-menu"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden border-t border-border bg-surface lg:hidden"
          >
            <ul className="flex flex-col px-5 py-3">
              {NAV_LINKS.map((link) => (
                <li key={link.href}>
                  <a
                    href={link.href}
                    onClick={() => setOpen(false)}
                    className={cn(
                      'flex items-center gap-3 border-b border-border py-3.5 text-base font-bold last:border-0',
                      active === link.href.slice(1) ? 'text-heading' : 'text-muted-foreground',
                    )}
                  >
                    <span
                      aria-hidden="true"
                      className={cn('size-2 rounded-full', active === link.href.slice(1) ? 'bg-sun' : 'bg-transparent')}
                    />
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
            <div className="px-5 pb-5">
              <a
                href="#request"
                onClick={() => setOpen(false)}
                className="flex h-12 items-center justify-center gap-2 rounded-md bg-sun font-bold text-slate-ink"
              >
                Get Started <ArrowRight className="size-4" />
              </a>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  )
}
