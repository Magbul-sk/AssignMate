import { animate, createDrawable, createScope, createTimeline, stagger, utils } from 'animejs'
import { AlertTriangle, Check, Copy, Handshake, Mail, MailCheck, MessageCircle, RotateCcw } from 'lucide-react'
import { motion, useReducedMotion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { Button } from '@/components/common/Button'
import { useConfig } from '@/context/ConfigContext'
import type { SubmissionResponse } from '@/types/assignment'
import { formatPrice } from '@/utils/pricing'

const BURST_COUNT = 18
const COLORS = ['#F1D204', '#F18B6D', '#FFFFFF', '#B79AD6', '#34D399']

export function SuccessScreen({ result, onReset }: { result: SubmissionResponse; onReset: () => void }) {
  const { config } = useConfig()
  const root = useRef<HTMLDivElement>(null)
  const reduceMotion = useReducedMotion()
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (reduceMotion || !root.current) return
    const scope = createScope({ root: root.current }).add(() => {
      const timeline = createTimeline({ defaults: { ease: 'outExpo' } })
      timeline
        .add('.success-badge', { scale: [0.4, 1], opacity: [0, 1], duration: 700, ease: 'outBack(1.8)' })
        .add(createDrawable('.success-ring'), { draw: ['0 0', '0 1'], duration: 900, ease: 'inOutQuad' }, '-=500')
        .add(createDrawable('.success-check'), { draw: ['0 0', '0 1'], duration: 500, ease: 'outQuad' }, '-=300')
        .add(
          '.success-dot',
          {
            translateX: () => utils.random(-150, 150),
            translateY: () => utils.random(-130, 60),
            scale: [{ to: () => utils.random(8, 14) / 10, duration: 200 }, { to: 0, duration: 900 }],
            opacity: [{ to: 1, duration: 100 }, { to: 0, duration: 1000, delay: 200 }],
            duration: 1300,
            delay: stagger(15),
          },
          '-=700',
        )
      animate('.success-glow', { scale: [0.9, 1.15], opacity: [0.5, 0.9], duration: 2400, loop: true, alternate: true, ease: 'inOutSine' })
    })
    return () => scope.revert()
  }, [reduceMotion])

  const copyReference = async () => {
    try {
      await navigator.clipboard.writeText(result.reference_number)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      /* clipboard not available */
    }
  }

  const price = formatPrice(result.estimated_price, {
    currency_symbol: result.currency_symbol ?? config.currency_symbol,
    currency_code: result.currency_code ?? config.currency_code,
  })
  // 'pending' = saved, and the emails are being sent in the background right now.
  const emailPending = result.email_status === 'pending'
  const emailOk = emailPending || result.email_status === 'sent' || result.confirmation_email_sent

  return (
    <div ref={root} className="relative flex flex-col items-center px-2 py-6 text-center sm:py-10">
      {/* animated badge */}
      <div className="relative grid size-32 place-items-center">
        <span className="success-glow absolute inset-2 rounded-full bg-gradient-to-br from-electric/50 to-violet-brand/50 blur-2xl" />
        {Array.from({ length: BURST_COUNT }, (_, i) => (
          <span
            key={i}
            className="success-dot absolute top-1/2 left-1/2 size-2 -translate-x-1/2 -translate-y-1/2 rounded-full opacity-0"
            style={{ background: COLORS[i % COLORS.length] }}
            aria-hidden="true"
          />
        ))}
        <span className="success-badge relative grid size-28 place-items-center rounded-full bg-gradient-to-br from-electric to-violet-brand shadow-[0_20px_60px_-15px_rgba(241,210,4,0.8)]">
          <svg viewBox="0 0 100 100" className="size-24" aria-hidden="true">
            <circle className="success-ring" cx="50" cy="50" r="44" fill="none" stroke="rgba(34,47,54,0.35)" strokeWidth="3" />
            <path
              className="success-check"
              d="M30 51 L44 65 L71 37"
              fill="none"
              stroke="#222f36"
              strokeWidth="7"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </span>
      </div>

      <motion.h3
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.5, duration: 0.6 }}
        className="mt-8 text-2xl font-bold text-white sm:text-3xl"
      >
        Your Request Has Been Received!
      </motion.h3>
      <motion.p
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.65, duration: 0.6 }}
        className="mt-3 max-w-md text-muted-foreground"
      >
        Thank you! Your request is now under review. We’ll contact you on WhatsApp or by email to discuss the next
        steps.
      </motion.p>

      <motion.div
        initial={{ opacity: 0, y: 16, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ delay: 0.8, duration: 0.6 }}
        className="mt-8 w-full max-w-md rounded-2xl bg-white/[0.04] p-5 ring-1 ring-white/[0.08]"
      >
        <p className="text-xs font-semibold tracking-[0.14em] text-electric uppercase">Your reference number</p>
        <div className="mt-2 flex items-center justify-center gap-3">
          <span className="font-mono text-2xl font-bold tracking-wider text-white">{result.reference_number}</span>
          <button
            type="button"
            onClick={copyReference}
            className="grid size-9 place-items-center rounded-lg bg-white/[0.06] text-muted-foreground transition-colors hover:bg-white/10 hover:text-white"
            aria-label="Copy reference number"
          >
            {copied ? <Check className="size-4 text-emerald-300" /> : <Copy className="size-4" />}
          </button>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3 border-t border-white/[0.07] pt-4 text-left text-sm">
          <div>
            <p className="text-xs text-muted-foreground">Estimated price</p>
            <p className="mt-0.5 font-display text-xl font-bold text-white">{price}</p>
            <p className="flex items-center gap-1 text-[11px] text-emerald-300">
              <Handshake className="size-3" /> Negotiable
            </p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Documents received</p>
            <p className="mt-0.5 font-display text-xl font-bold text-white">{result.uploaded_files.length}</p>
          </div>
        </div>
      </motion.div>

      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 1 }}
        role="status"
        className={
          emailOk
            ? 'mt-4 flex w-full max-w-md items-start gap-3 rounded-2xl bg-emerald-500/10 p-4 text-left text-sm text-emerald-100 ring-1 ring-emerald-400/25'
            : 'mt-4 flex w-full max-w-md items-start gap-3 rounded-2xl bg-amber-500/10 p-4 text-left text-sm text-amber-100 ring-1 ring-amber-400/25'
        }
      >
        {emailPending ? (
          <Mail className="mt-0.5 size-4 shrink-0 text-emerald-300" />
        ) : emailOk ? (
          <MailCheck className="mt-0.5 size-4 shrink-0 text-emerald-300" />
        ) : (
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-300" />
        )}
        <span>{result.message}</span>
      </motion.div>

      <p className="mt-4 max-w-md text-xs text-muted-foreground">
        This is a negotiable estimate – your request has not yet been accepted, and we’ll agree the final price with
        you after review.
      </p>

      <div className="mt-7 flex flex-col gap-3 sm:flex-row">
        {config.whatsapp_number && (
          <Button variant="whatsapp" asChild>
            <a
              href={`https://wa.me/${config.whatsapp_number}?text=${encodeURIComponent(`Hi AssignMate, my request reference is ${result.reference_number}.`)}`}
              target="_blank"
              rel="noopener noreferrer"
            >
              <MessageCircle /> Message us on WhatsApp
            </a>
          </Button>
        )}
        <Button variant="outline" onClick={onReset}>
          <RotateCcw /> Submit another request
        </Button>
      </div>
    </div>
  )
}
