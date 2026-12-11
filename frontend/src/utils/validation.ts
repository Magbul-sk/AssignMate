import type { AssignmentFormData, FormErrors, FormField } from '@/types/assignment'
import { MAX_WEIGHTAGE, MIN_WEIGHTAGE, parseWeightage } from './pricing'

/* Rules mirror the backend Pydantic schema. The backend is always the final authority. */

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
const COUNTRY_CODE_RE = /^\+[1-9]\d{0,3}$/
const HAS_LETTER_RE = /\p{L}/u
export const MAX_DEADLINE_AHEAD_DAYS = 730

export const ALLOWED_EXTENSIONS = ['.pdf', '.doc', '.docx'] as const
const ALLOWED_MIME = new Set([
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/octet-stream',
  'application/x-zip-compressed',
  'application/zip',
  '',
])

export const normalisePhone = (value: string) => value.replace(/[\s\-().]/g, '')

export function todayIso(now = new Date()): string {
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60_000)
  return local.toISOString().slice(0, 10)
}

export function addDaysIso(days: number, now = new Date()): string {
  const d = new Date(now)
  d.setDate(d.getDate() + days)
  return todayIso(d)
}

type Validator = (data: AssignmentFormData) => string | undefined

const validators: Partial<Record<FormField, Validator>> = {
  fullName: ({ fullName }) => {
    const v = fullName.trim()
    if (!v) return 'Please tell us your full name.'
    if (v.length < 2) return 'Your name looks a little short.'
    if (v.length > 120) return 'Please keep your name under 120 characters.'
    if (!HAS_LETTER_RE.test(v)) return 'Please enter your name using letters.'
  },
  email: ({ email }) => {
    const v = email.trim()
    if (!v) return 'We need your email to send your confirmation.'
    if (v.length > 254 || !EMAIL_RE.test(v)) return 'That email address doesn’t look quite right.'
  },
  countryCode: ({ countryCode }) => {
    if (!countryCode) return 'Choose your country code.'
    if (!COUNTRY_CODE_RE.test(countryCode)) return 'Choose a valid country code.'
  },
  whatsappNumber: ({ whatsappNumber }) => {
    const v = normalisePhone(whatsappNumber)
    if (!v) return 'Add your WhatsApp number so we can reach you.'
    if (v.startsWith('+')) return 'Enter the number without the country code.'
    if (!/^\d+$/.test(v)) return 'Use digits only.'
    if (v.length < 6 || v.length > 15) return 'WhatsApp numbers are usually 6–15 digits.'
  },
  subject: ({ subject }) => {
    const v = subject.trim()
    if (!v) return 'Which subject or module is this for?'
    if (v.length < 2) return 'Please add a little more detail.'
    if (v.length > 150) return 'Please keep this under 150 characters.'
  },
  assignmentTitle: ({ assignmentTitle }) => {
    if (assignmentTitle.trim().length > 200) return 'Please keep the title under 200 characters.'
  },
  weightage: ({ weightage }) => {
    if (String(weightage).trim() === '') return 'Enter the assignment weightage.'
    if (parseWeightage(weightage) === null)
      return `Weightage must be a whole number between ${MIN_WEIGHTAGE} and ${MAX_WEIGHTAGE}.`
  },
  submissionDate: ({ submissionDate }) => {
    if (!submissionDate) return 'When is it due?'
    if (submissionDate < todayIso()) return 'The submission date can’t be in the past.'
    if (submissionDate > addDaysIso(MAX_DEADLINE_AHEAD_DAYS)) return 'That date is too far in the future.'
  },
  submissionTime: ({ submissionTime }) => {
    if (!submissionTime) return 'Add the submission time.'
    if (!/^\d{2}:\d{2}$/.test(submissionTime)) return 'Use the HH:MM format.'
  },
  projectType: ({ projectType }) => {
    if (!projectType) return 'Is this an individual or group project?'
  },
  supportTypes: ({ supportTypes }) => {
    if (supportTypes.length === 0) return 'Pick at least one kind of support.'
  },
  assignmentDescription: ({ assignmentDescription }) => {
    const v = assignmentDescription.trim()
    if (!v) return 'Tell us what the assignment involves.'
    if (v.length < 20) return `A little more detail please (at least 20 characters, ${v.length} so far).`
    if (v.length > 5000) return 'Please keep this under 5,000 characters.'
  },
  additionalNotes: ({ additionalNotes }) => {
    if (additionalNotes.trim().length > 2000) return 'Please keep notes under 2,000 characters.'
  },
  acceptedTerms: ({ acceptedTerms }) => {
    if (!acceptedTerms) return 'Please confirm the declaration to continue.'
  },
}

export const STEP_FIELDS: FormField[][] = [
  ['fullName', 'email', 'countryCode', 'whatsappNumber'],
  ['subject', 'assignmentTitle', 'weightage', 'submissionDate', 'submissionTime', 'projectType'],
  ['supportTypes', 'assignmentDescription', 'additionalNotes'],
  ['files'],
  ['acceptedTerms'],
]

export function validateField(field: FormField, data: AssignmentFormData): string | undefined {
  return validators[field]?.(data)
}

export function validateStep(step: number, data: AssignmentFormData, limits?: FileLimits): FormErrors {
  const errors: FormErrors = {}
  for (const field of STEP_FIELDS[step] ?? []) {
    const message = field === 'files' ? validateFileList(data.files, limits) : validateField(field, data)
    if (message) errors[field] = message
  }
  return errors
}

export function validateAll(data: AssignmentFormData, limits?: FileLimits): FormErrors {
  return STEP_FIELDS.reduce<FormErrors>((acc, _, step) => ({ ...acc, ...validateStep(step, data, limits) }), {})
}

export function firstInvalidStep(errors: FormErrors): number {
  const index = STEP_FIELDS.findIndex((fields) => fields.some((f) => errors[f]))
  return index === -1 ? 0 : index
}

/* ------------------------------------------------------------------ files */

export interface FileLimits {
  maxSizeMb: number
  maxFiles: number
  /** All files together (the host limits the size of one request). */
  maxTotalMb?: number
}

export const DEFAULT_FILE_LIMITS: FileLimits = { maxSizeMb: 10, maxFiles: 5 }

export function fileExtension(name: string): string {
  const i = name.lastIndexOf('.')
  return i === -1 ? '' : name.slice(i).toLowerCase()
}

export function validateFile(file: File, limits: FileLimits = DEFAULT_FILE_LIMITS): string | undefined {
  const ext = fileExtension(file.name)
  if (!(ALLOWED_EXTENSIONS as readonly string[]).includes(ext))
    return `“${file.name}” isn’t supported. Upload PDF, DOC or DOCX files.`
  if (!ALLOWED_MIME.has(file.type)) return `“${file.name}” has an unexpected file type.`
  if (file.size === 0) return `“${file.name}” is empty.`
  if (file.size > limits.maxSizeMb * 1024 * 1024) return `“${file.name}” is larger than ${limits.maxSizeMb} MB.`
}

export function validateFileList(files: File[], limits: FileLimits = DEFAULT_FILE_LIMITS): string | undefined {
  if (files.length > limits.maxFiles) return `You can upload up to ${limits.maxFiles} files.`
  for (const file of files) {
    const error = validateFile(file, limits)
    if (error) return error
  }
  if (limits.maxTotalMb && totalBytes(files) > limits.maxTotalMb * 1024 * 1024)
    return `Your files add up to more than ${limits.maxTotalMb} MB. Please upload fewer or smaller files.`
}

export function totalBytes(files: File[]): number {
  return files.reduce((sum, file) => sum + file.size, 0)
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}
