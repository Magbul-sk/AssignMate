import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { AssignmentFormData, FormErrors, FormField } from '@/types/assignment'
import { type FileLimits, STEP_FIELDS, validateField, validateFileList, validateStep } from '@/utils/validation'

export const TOTAL_STEPS = 5
const STORAGE_KEY = 'assignmate.form.v1'

export const INITIAL_FORM_DATA: AssignmentFormData = {
  fullName: '',
  email: '',
  countryCode: '+44',
  whatsappNumber: '',
  subject: '',
  assignmentTitle: '',
  weightage: '',
  submissionDate: '',
  submissionTime: '23:59',
  projectType: '',
  supportTypes: [],
  assignmentDescription: '',
  additionalNotes: '',
  files: [],
  acceptedTerms: false,
}

/** Restore text fields from sessionStorage (files and the declaration are never persisted). */
function loadDraft(): AssignmentFormData {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY)
    if (!raw) return INITIAL_FORM_DATA
    const saved = JSON.parse(raw) as Partial<AssignmentFormData>
    return { ...INITIAL_FORM_DATA, ...saved, files: [], acceptedTerms: false }
  } catch {
    return INITIAL_FORM_DATA
  }
}

export function useMultiStepForm(fileLimits: FileLimits) {
  const [step, setStep] = useState(0)
  const [direction, setDirection] = useState<1 | -1>(1)
  const [data, setData] = useState<AssignmentFormData>(loadDraft)
  const [errors, setErrors] = useState<FormErrors>({})
  const [touched, setTouched] = useState<Partial<Record<FormField, boolean>>>({})
  const [shakeKey, setShakeKey] = useState(0)
  const startedAt = useRef<number | null>(null)

  // Persist draft text fields so a refresh doesn't lose the student's work.
  useEffect(() => {
    const { files: _files, acceptedTerms: _accepted, ...rest } = data
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(rest))
    } catch {
      /* storage unavailable (private mode) – ignore */
    }
  }, [data])

  const markStarted = useCallback(() => {
    if (startedAt.current === null) startedAt.current = Date.now()
  }, [])

  const dataRef = useRef(data)
  const touchedRef = useRef(touched)
  touchedRef.current = touched

  const setField = useCallback(
    <K extends FormField>(field: K, value: AssignmentFormData[K]) => {
      markStarted()
      const next = { ...dataRef.current, [field]: value }
      dataRef.current = next
      setData(next)
      // Re-validate live once a field has been touched or already shows an error.
      setErrors((prev) => {
        if (!prev[field] && !touchedRef.current[field]) return prev
        const message = field === 'files' ? validateFileList(next.files, fileLimits) : validateField(field, next)
        return { ...prev, [field]: message }
      })
    },
    [fileLimits, markStarted],
  )

  /** On blur: only validate fields that have a value, so tabbing through doesn't nag. */
  const touchField = useCallback((field: FormField) => {
    const value = dataRef.current[field]
    const isEmpty = typeof value === 'string' ? value.trim() === '' : false
    if (isEmpty && !touchedRef.current[field]) return
    setTouched((t) => (t[field] ? t : { ...t, [field]: true }))
    setErrors((prev) => ({ ...prev, [field]: validateField(field, dataRef.current) }))
  }, [])

  const validateCurrent = useCallback((): boolean => {
    const stepErrors = validateStep(step, data, fileLimits)
    const fields = STEP_FIELDS[step]
    setErrors((prev) => {
      const cleared = { ...prev }
      fields.forEach((f) => delete cleared[f])
      return { ...cleared, ...stepErrors }
    })
    setTouched((t) => ({ ...t, ...Object.fromEntries(fields.map((f) => [f, true])) }))
    const ok = Object.keys(stepErrors).length === 0
    if (!ok) setShakeKey((k) => k + 1)
    return ok
  }, [data, fileLimits, step])

  const next = useCallback(() => {
    if (!validateCurrent()) return false
    setDirection(1)
    setStep((s) => Math.min(s + 1, TOTAL_STEPS - 1))
    return true
  }, [validateCurrent])

  const back = useCallback(() => {
    setDirection(-1)
    setStep((s) => Math.max(s - 1, 0))
  }, [])

  const goTo = useCallback(
    (target: number) => {
      setDirection(target > step ? 1 : -1)
      setStep(Math.max(0, Math.min(target, TOTAL_STEPS - 1)))
    },
    [step],
  )

  const applyServerErrors = useCallback((serverErrors: FormErrors) => {
    setErrors((prev) => ({ ...prev, ...serverErrors }))
    setShakeKey((k) => k + 1)
  }, [])

  const reset = useCallback(() => {
    sessionStorage.removeItem(STORAGE_KEY)
    dataRef.current = INITIAL_FORM_DATA
    setData(INITIAL_FORM_DATA)
    setErrors({})
    setTouched({})
    setDirection(-1)
    setStep(0)
    startedAt.current = null
  }, [])

  const elapsedSeconds = useCallback(
    () => (startedAt.current === null ? 0 : (Date.now() - startedAt.current) / 1000),
    [],
  )

  return useMemo(
    () => ({
      step,
      direction,
      data,
      errors,
      shakeKey,
      isFirst: step === 0,
      isLast: step === TOTAL_STEPS - 1,
      setField,
      touchField,
      next,
      back,
      goTo,
      validateCurrent,
      applyServerErrors,
      reset,
      elapsedSeconds,
      markStarted,
    }),
    [step, direction, data, errors, shakeKey, setField, touchField, next, back, goTo, validateCurrent, applyServerErrors, reset, elapsedSeconds, markStarted],
  )
}

export type MultiStepForm = ReturnType<typeof useMultiStepForm>
