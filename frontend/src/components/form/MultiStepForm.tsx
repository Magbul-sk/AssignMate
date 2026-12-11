import { ArrowLeft, ArrowRight, Lock, Send } from 'lucide-react'
import { AnimatePresence, motion, useAnimate, useReducedMotion } from 'motion/react'
import { type FormEvent, useEffect, useMemo, useRef, useState } from 'react'
import { Button } from '@/components/common/Button'
import { LoadingSpinner } from '@/components/common/LoadingSpinner'
import { useConfig } from '@/context/ConfigContext'
import { useStats } from '@/context/StatsContext'
import { FORM_STEPS } from '@/data/content'
import { TOTAL_STEPS, useMultiStepForm } from '@/hooks/useMultiStepForm'
import { ApiError } from '@/services/api'
import { mapApiFieldErrors, submitAssignmentRequest } from '@/services/requestService'
import type { SubmissionResponse } from '@/types/assignment'
import { firstInvalidStep, validateAll } from '@/utils/validation'
import { AssignmentDetailsStep } from './AssignmentDetailsStep'
import { FormProgressBar, FormStepList } from './FormProgress'
import { PersonalDetailsStep } from './PersonalDetailsStep'
import { PriceEstimate } from './PriceEstimate'
import { ReviewSubmitStep, type SubmitState } from './ReviewSubmitStep'
import { SuccessScreen } from './SuccessScreen'
import { SupportRequirementsStep } from './SupportRequirementsStep'
import { UploadDocumentsStep } from './UploadDocumentsStep'

const STEP_COMPONENTS = [PersonalDetailsStep, AssignmentDetailsStep, SupportRequirementsStep, UploadDocumentsStep]

const slide = {
  enter: (dir: number) => ({ x: dir * 48, opacity: 0, filter: 'blur(4px)' }),
  center: { x: 0, opacity: 1, filter: 'blur(0px)' },
  exit: (dir: number) => ({ x: dir * -48, opacity: 0, filter: 'blur(4px)' }),
}

export function MultiStepForm() {
  const { config, status: configStatus } = useConfig()
  const limits = useMemo(
    () => ({
      maxSizeMb: config.max_upload_size_mb,
      maxFiles: config.max_upload_files,
      maxTotalMb: config.max_total_upload_mb,
    }),
    [config.max_upload_size_mb, config.max_upload_files, config.max_total_upload_mb],
  )
  const form = useMultiStepForm(limits)
  const { refresh: refreshStats } = useStats()
  const { step, direction, isFirst, isLast, shakeKey, markStarted } = form
  const [maxReached, setMaxReached] = useState(0)
  const [submitState, setSubmitState] = useState<SubmitState>({ status: 'idle', progress: 0 })
  const [result, setResult] = useState<SubmissionResponse | null>(null)
  const submittingRef = useRef(false)
  const containerRef = useRef<HTMLDivElement>(null)
  const honeypotRef = useRef<HTMLInputElement>(null)
  const [scope, animateScope] = useAnimate<HTMLDivElement>()
  const reduceMotion = useReducedMotion()
  const submitting = submitState.status === 'submitting'

  useEffect(() => markStarted(), [markStarted])
  useEffect(() => setMaxReached((m) => Math.max(m, step)), [step])

  // Friendly "shake" + focus the first invalid field when validation fails.
  useEffect(() => {
    if (!shakeKey) return
    if (!reduceMotion && scope.current) {
      animateScope(scope.current, { x: [0, -10, 9, -6, 4, 0] }, { duration: 0.45, ease: 'easeInOut' })
    }
    const timer = window.setTimeout(() => {
      const invalid = scope.current?.querySelector<HTMLElement>('[aria-invalid="true"]')
      invalid?.focus({ preventScroll: false })
    }, 60)
    return () => window.clearTimeout(timer)
  }, [shakeKey, animateScope, scope, reduceMotion])

  // Keep the top of the form in view when moving between steps on small screens.
  const scrollToTop = () => {
    const el = containerRef.current
    if (!el) return
    const top = el.getBoundingClientRect().top + window.scrollY - 96
    if (window.scrollY > top) window.scrollTo({ top, behavior: reduceMotion ? 'auto' : 'smooth' })
  }

  const handleContinue = () => {
    if (form.next()) scrollToTop()
  }

  const handleBack = () => {
    form.back()
    scrollToTop()
  }

  const handleSubmit = async (event?: FormEvent) => {
    event?.preventDefault()
    if (!isLast) {
      handleContinue()
      return
    }
    if (submittingRef.current) return // prevent duplicate submissions
    if (!form.validateCurrent()) return

    const allErrors = validateAll(form.data, limits)
    if (Object.keys(allErrors).length) {
      form.applyServerErrors(allErrors)
      form.goTo(firstInvalidStep(allErrors))
      return
    }

    submittingRef.current = true
    setSubmitState({ status: 'submitting', progress: 0 })
    try {
      const response = await submitAssignmentRequest(
        form.data,
        form.elapsedSeconds(),
        (progress) => setSubmitState((s) => ({ ...s, progress })),
        honeypotRef.current?.value ?? '',
      )
      setSubmitState({ status: 'idle', progress: 100 })
      setResult(response)
      refreshStats() // the "students helped" counter goes up straight away
      sessionStorage.removeItem('assignmate.form.v1')
      scrollToTop()
    } catch (error) {
      const apiError =
        error instanceof ApiError ? error : new ApiError('Something went wrong. Please try again.', 0)
      const fieldErrors = mapApiFieldErrors(apiError)
      setSubmitState({ status: 'error', progress: 0, error: apiError.message })
      if (Object.keys(fieldErrors).length) {
        form.applyServerErrors(fieldErrors)
        const target = firstInvalidStep(fieldErrors)
        if (target !== step) form.goTo(target)
      }
    } finally {
      submittingRef.current = false
    }
  }

  const handleReset = () => {
    form.reset()
    setResult(null)
    setMaxReached(0)
    setSubmitState({ status: 'idle', progress: 0 })
    scrollToTop()
  }

  const StepComponent = STEP_COMPONENTS[step]
  const meta = FORM_STEPS[step]

  return (
    <div ref={containerRef} className="glass-strong gradient-border relative overflow-hidden rounded-[1.75rem] shadow-[0_40px_120px_-40px_rgba(0,0,0,0.9)]">
      <AnimatePresence mode="wait" initial={false}>
        {result ? (
          <motion.div
            key="success"
            initial={{ opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
            className="p-6 sm:p-10"
          >
            <SuccessScreen result={result} onReset={handleReset} />
          </motion.div>
        ) : (
          <motion.div
            key="form"
            exit={{ opacity: 0, scale: 0.98 }}
            transition={{ duration: 0.3 }}
            className="grid lg:grid-cols-[17rem_1fr]"
          >
            {/* sidebar */}
            <aside className="hidden border-r border-white/[0.06] bg-white/[0.015] p-6 lg:flex lg:flex-col lg:justify-between">
              <div>
                <p className="mb-5 text-xs font-semibold tracking-[0.14em] text-muted-foreground uppercase">Your request</p>
                <FormStepList step={step} maxReached={maxReached} onStepClick={form.goTo} disabled={submitting} />
              </div>
              <div className="mt-8 space-y-4">
                <PriceEstimate weightage={form.data.weightage} variant="compact" />
                <p className="flex items-center gap-2 text-xs text-muted-foreground">
                  <Lock className="size-3.5" /> Your details are sent securely and never shared.
                </p>
              </div>
            </aside>

            {/* main */}
            <form onSubmit={handleSubmit} noValidate className="flex min-w-0 flex-col p-5 sm:p-8 lg:p-10">
              <FormProgressBar step={step} total={TOTAL_STEPS} />

              {/* Spam trap: moved off-screen and skipped by keyboard and screen readers, so people never fill it in.
                  Bots that fill every field get a fake "success" and nothing is saved. */}
              <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
                {/* a neutral name, so the browser's own autofill (e.g. "company") never fills it for a real person */}
                <label htmlFor="am-hp-field">Leave this field empty</label>
                <input ref={honeypotRef} id="am-hp-field" name="am_hp_field" type="text" tabIndex={-1} autoComplete="off" defaultValue="" />
              </div>

              <div className="relative mt-7 flex-1">
                <AnimatePresence mode="wait" custom={direction} initial={false}>
                  <motion.div
                    key={step}
                    custom={direction}
                    variants={reduceMotion ? undefined : slide}
                    initial="enter"
                    animate="center"
                    exit="exit"
                    transition={{ duration: 0.38, ease: [0.22, 1, 0.36, 1] }}
                  >
                    <div className="mb-7">
                      <h3 className="text-2xl font-bold text-white sm:text-[1.75rem]">{meta.heading}</h3>
                      <p className="mt-1.5 text-muted-foreground">{meta.description}</p>
                    </div>
                    <div ref={scope}>
                      {StepComponent ? (
                        <StepComponent form={form} config={config} />
                      ) : (
                        <ReviewSubmitStep form={form} config={config} submitState={submitState} />
                      )}
                    </div>
                  </motion.div>
                </AnimatePresence>
              </div>

              {configStatus === 'offline' && (
                <p className="mt-6 rounded-xl bg-amber-500/10 px-4 py-3 text-[13px] text-amber-100 ring-1 ring-amber-400/20">
                  We can’t reach the AssignMate server right now. You can keep filling in the form – please try
                  submitting again in a moment.
                </p>
              )}

              <div className="mt-8 flex items-center justify-between gap-3 border-t border-white/[0.06] pt-6">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={handleBack}
                  disabled={isFirst || submitting}
                  className={isFirst ? 'invisible' : undefined}
                >
                  <ArrowLeft /> Back
                </Button>

                {isLast ? (
                  <Button type="submit" size="lg" disabled={submitting} aria-busy={submitting} magnetic={!submitting} shimmer={!submitting}>
                    {submitting ? (
                      <>
                        <LoadingSpinner className="size-4" label="Submitting" /> Submitting…
                      </>
                    ) : (
                      <>
                        Submit My Request <Send />
                      </>
                    )}
                  </Button>
                ) : (
                  <Button type="submit" size="lg" magnetic>
                    {step === 3 && form.data.files.length === 0 ? 'Skip & continue' : 'Continue'}
                    <ArrowRight className="transition-transform group-hover:translate-x-0.5" />
                  </Button>
                )}
              </div>
            </form>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
