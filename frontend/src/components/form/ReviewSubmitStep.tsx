import { AlertTriangle, Handshake, Pencil } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import type { ReactNode } from 'react'
import { Checkbox } from '@/components/ui/checkbox'
import { DECLARATION_TEXT, PROJECT_TYPE_OPTIONS, SUPPORT_OPTIONS } from '@/data/content'
import { cn } from '@/lib/utils'
import { calculateEstimatedPrice, formatPrice } from '@/utils/pricing'
import { formatBytes, normalisePhone } from '@/utils/validation'
import { errorId } from './FormField'
import type { StepProps } from './types'

export interface SubmitState {
  status: 'idle' | 'submitting' | 'error'
  progress: number
  error?: string
}

function Section({ title, step, onEdit, children, delay }: { title: string; step: number; onEdit: (s: number) => void; children: ReactNode; delay: number }) {
  return (
    <motion.section
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, delay, ease: [0.22, 1, 0.36, 1] }}
      className="rounded-2xl bg-white/[0.03] p-4 ring-1 ring-white/[0.07] sm:p-5"
    >
      <div className="mb-3 flex items-center justify-between">
        <h4 className="text-xs font-semibold tracking-[0.12em] text-electric uppercase">{title}</h4>
        <button
          type="button"
          onClick={() => onEdit(step)}
          className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium text-muted-foreground transition-colors hover:bg-white/[0.07] hover:text-white"
          aria-label={`Edit ${title.toLowerCase()}`}
        >
          <Pencil className="size-3" /> Edit
        </button>
      </div>
      <dl className="grid gap-x-6 gap-y-2.5 text-sm sm:grid-cols-[10rem_1fr]">{children}</dl>
    </motion.section>
  )
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <>
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="min-w-0 font-medium break-words text-white">{children}</dd>
    </>
  )
}

const muted = (text: string) => <span className="font-normal text-muted-foreground/70 italic">{text}</span>

function formatDate(iso: string) {
  if (!iso) return ''
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' })
}

export function ReviewSubmitStep({ form, config, submitState }: StepProps & { submitState: SubmitState }) {
  const { data, errors, setField, goTo } = form
  const price = calculateEstimatedPrice(data.weightage)
  const fmt = (n: number) => formatPrice(n, config)
  const supportLabels = SUPPORT_OPTIONS.filter((o) => data.supportTypes.includes(o.value)).map((o) => o.label)
  const projectLabel = PROJECT_TYPE_OPTIONS.find((o) => o.value === data.projectType)?.label
  const submitting = submitState.status === 'submitting'

  return (
    <div className="grid gap-4">
      <Section title="Personal details" step={0} onEdit={goTo} delay={0}>
        <Row label="Full name">{data.fullName}</Row>
        <Row label="Email">{data.email}</Row>
        <Row label="WhatsApp number">
          {data.countryCode} {normalisePhone(data.whatsappNumber)}
        </Row>
      </Section>

      <Section title="Assignment details" step={1} onEdit={goTo} delay={0.06}>
        <Row label="Subject">{data.subject}</Row>
        <Row label="Assignment title">{data.assignmentTitle.trim() || muted('Not provided')}</Row>
        <Row label="Weightage">{data.weightage}%</Row>
        <Row label="Submission date">
          {formatDate(data.submissionDate)}
          {data.submissionTime && `, ${data.submissionTime}`}
        </Row>
        <Row label="Project type">{projectLabel}</Row>
      </Section>

      <Section title="Support" step={2} onEdit={goTo} delay={0.12}>
        <Row label="Support types">
          <span className="flex flex-wrap gap-1.5">
            {supportLabels.map((label) => (
              <span key={label} className="rounded-full bg-electric/15 px-2.5 py-0.5 text-xs font-medium text-white ring-1 ring-electric/30">
                {label}
              </span>
            ))}
          </span>
        </Row>
        <Row label="Description">
          <span className="line-clamp-6 font-normal whitespace-pre-line text-foreground/90">{data.assignmentDescription}</span>
        </Row>
        <Row label="Additional notes">
          {data.additionalNotes.trim() ? (
            <span className="font-normal whitespace-pre-line text-foreground/90">{data.additionalNotes}</span>
          ) : (
            muted('None')
          )}
        </Row>
      </Section>

      <Section title="Documents" step={3} onEdit={goTo} delay={0.18}>
        <Row label="Uploaded files">
          {data.files.length ? (
            <ul className="space-y-1">
              {data.files.map((f) => (
                <li key={`${f.name}-${f.size}`} className="truncate">
                  {f.name} <span className="font-normal text-muted-foreground">({formatBytes(f.size)})</span>
                </li>
              ))}
            </ul>
          ) : (
            muted('No documents attached')
          )}
        </Row>
      </Section>

      <motion.section
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, delay: 0.24 }}
        className="rounded-2xl bg-gradient-to-br from-electric/[0.14] via-white/[0.03] to-violet-brand/[0.12] p-5 ring-1 ring-electric/25"
      >
        <h4 className="mb-3 text-xs font-semibold tracking-[0.12em] text-electric uppercase">Estimated price</h4>
        <div className="flex items-end justify-between gap-4">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-400/10 px-2.5 py-1 text-xs font-semibold text-emerald-300 ring-1 ring-emerald-400/25">
            <Handshake className="size-3.5" /> Negotiable
          </span>
          <span className="font-display text-3xl font-extrabold text-white">{price === null ? '—' : fmt(price)}</span>
        </div>
        <p className="mt-3 text-xs text-muted-foreground">
          This is an estimate and it’s negotiable – we’ll agree the final price with you after reviewing your request.
          No payment is taken online.
          {!config.currency_confirmed && ' Currency will be confirmed when we contact you.'}
        </p>
      </motion.section>

      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.3 }}
        className={cn(
          'flex items-start gap-3 rounded-2xl p-4 ring-1 transition-colors',
          errors.acceptedTerms ? 'bg-rose-500/[0.06] ring-rose-400/40' : 'bg-white/[0.03] ring-white/[0.07]',
        )}
      >
        <Checkbox
          id="acceptedTerms"
          checked={data.acceptedTerms}
          disabled={submitting}
          onCheckedChange={(checked) => setField('acceptedTerms', checked === true)}
          aria-invalid={errors.acceptedTerms ? true : undefined}
          aria-describedby={errors.acceptedTerms ? errorId('acceptedTerms') : undefined}
          className="mt-0.5"
        />
        <div>
          <label htmlFor="acceptedTerms" className="cursor-pointer text-sm leading-relaxed text-foreground/90">
            {DECLARATION_TEXT}
          </label>
          <AnimatePresence>
            {errors.acceptedTerms && (
              <motion.p
                id={errorId('acceptedTerms')}
                role="alert"
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="mt-1.5 text-[13px] text-rose-300"
              >
                {errors.acceptedTerms}
              </motion.p>
            )}
          </AnimatePresence>
        </div>
      </motion.div>

      <AnimatePresence>
        {submitting && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden"
            aria-live="polite"
          >
            <div className="rounded-2xl bg-white/[0.04] p-4 ring-1 ring-white/[0.07]">
              <div className="flex items-center justify-between text-sm">
                <span className="text-foreground/90">
                  {submitState.progress < 100
                    ? data.files.length
                      ? 'Uploading your documents…'
                      : 'Sending your request…'
                    : 'Saving your request and notifying our team…'}
                </span>
                <span className="font-mono text-muted-foreground">{submitState.progress}%</span>
              </div>
              <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-white/[0.07]">
                <motion.div
                  className="h-full rounded-full bg-gradient-to-r from-electric to-violet-brand"
                  animate={{ width: `${Math.max(4, submitState.progress)}%` }}
                  transition={{ ease: 'easeOut', duration: 0.3 }}
                />
              </div>
            </div>
          </motion.div>
        )}
        {submitState.status === 'error' && submitState.error && (
          <motion.div
            role="alert"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="flex items-start gap-3 rounded-2xl bg-rose-500/10 p-4 text-sm text-rose-100 ring-1 ring-rose-400/30"
          >
            <AlertTriangle className="mt-0.5 size-4 shrink-0 text-rose-300" />
            <div>
              <p className="font-semibold">We couldn’t submit your request</p>
              <p className="mt-0.5 text-rose-100/85">{submitState.error}</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
