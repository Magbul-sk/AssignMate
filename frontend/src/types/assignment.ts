export type ProjectType = 'individual' | 'group'

export type SupportType =
  | 'assignment_guidance'
  | 'research_support'
  | 'proofreading'
  | 'referencing_support'
  | 'tutoring'
  | 'other'

/** All values held by the multi-step form. Numeric inputs are kept as strings while editing. */
export interface AssignmentFormData {
  fullName: string
  email: string
  countryCode: string
  whatsappNumber: string

  subject: string
  assignmentTitle: string
  weightage: string
  submissionDate: string
  submissionTime: string
  projectType: ProjectType | ''

  supportTypes: SupportType[]
  assignmentDescription: string
  additionalNotes: string

  files: File[]

  acceptedTerms: boolean
}

export type FormField = keyof AssignmentFormData
export type FormErrors = Partial<Record<FormField, string>>

export interface PublicConfig {
  app_name: string
  currency_code: string | null
  currency_symbol: string | null
  currency_confirmed: boolean
  min_weightage: number
  max_weightage: number
  max_upload_size_mb: number
  max_upload_files: number
  /** All files of one request together. */
  max_total_upload_mb: number
  allowed_file_types: string[]
  whatsapp_number: string | null
  contact_email: string | null
  support_types: Record<SupportType, string>
  project_types: Record<ProjectType, string>
}

export interface PublicStats {
  students_helped: number
  requests_received: number
}

export type EmailStatus = 'sent' | 'partial' | 'failed' | 'not_configured' | 'pending'

export interface SubmissionResponse {
  reference_number: string
  created_at: string
  weightage: number
  estimated_price: number
  currency_code: string | null
  currency_symbol: string | null
  uploaded_files: { name: string; size_bytes: number }[]
  email_status: EmailStatus
  admin_notified: boolean
  confirmation_email_sent: boolean
  message: string
}

export interface ApiFieldError {
  field: string
  label: string
  message: string
}

export interface ApiErrorBody {
  detail: string
  code: string
  errors?: ApiFieldError[]
}
