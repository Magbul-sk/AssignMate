import type {
  AssignmentFormData,
  FormErrors,
  FormField,
  PublicConfig,
  PublicStats,
  SubmissionResponse,
} from '@/types/assignment'
import { normalisePhone } from '@/utils/validation'
import { type ApiError, getJson, postMultipart } from './api'

export function fetchPublicConfig(signal?: AbortSignal): Promise<PublicConfig> {
  return getJson<PublicConfig>('/api/config', { signal })
}

/** Live counters (students helped, requests received), counted by the backend from the saved requests. */
export function fetchPublicStats(signal?: AbortSignal): Promise<PublicStats> {
  return getJson<PublicStats>('/api/stats', { signal, cache: 'no-store' })
}

/** Map backend snake_case field names to form fields. */
const FIELD_MAP: Record<string, FormField> = {
  full_name: 'fullName',
  email: 'email',
  country_code: 'countryCode',
  whatsapp_number: 'whatsappNumber',
  subject: 'subject',
  assignment_title: 'assignmentTitle',
  weightage: 'weightage',
  submission_date: 'submissionDate',
  submission_time: 'submissionTime',
  project_type: 'projectType',
  support_types: 'supportTypes',
  assignment_description: 'assignmentDescription',
  additional_notes: 'additionalNotes',
  files: 'files',
  accepted_terms: 'acceptedTerms',
}

export function mapApiFieldErrors(error: ApiError): FormErrors {
  const errors: FormErrors = {}
  for (const item of error.fieldErrors) {
    const field = FIELD_MAP[item.field]
    if (field && !errors[field]) errors[field] = item.message
  }
  return errors
}

export function buildRequestFormData(data: AssignmentFormData, elapsedSeconds: number, honeypot = ''): FormData {
  const fd = new FormData()
  fd.append('full_name', data.fullName.trim())
  fd.append('email', data.email.trim())
  fd.append('country_code', data.countryCode)
  fd.append('whatsapp_number', normalisePhone(data.whatsappNumber))
  fd.append('subject', data.subject.trim())
  if (data.assignmentTitle.trim()) fd.append('assignment_title', data.assignmentTitle.trim())
  fd.append('weightage', String(Number(data.weightage)))
  fd.append('submission_date', data.submissionDate)
  fd.append('submission_time', data.submissionTime)
  fd.append('project_type', data.projectType)
  data.supportTypes.forEach((type) => fd.append('support_types', type))
  fd.append('assignment_description', data.assignmentDescription.trim())
  if (data.additionalNotes.trim()) fd.append('additional_notes', data.additionalNotes.trim())
  fd.append('accepted_terms', String(data.acceptedTerms))
  data.files.forEach((file) => fd.append('files', file, file.name))
  // Spam protection: the hidden honeypot field (always empty for humans) + time spent on the form.
  fd.append('company_website', honeypot)
  fd.append('form_elapsed_seconds', String(Math.round(elapsedSeconds)))
  return fd
}

export function submitAssignmentRequest(
  data: AssignmentFormData,
  elapsedSeconds: number,
  onProgress?: (percent: number) => void,
  honeypot = '',
): Promise<SubmissionResponse> {
  return postMultipart<SubmissionResponse>('/api/requests', buildRequestFormData(data, elapsedSeconds, honeypot), {
    onProgress,
  })
}
