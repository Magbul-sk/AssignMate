import type { MultiStepForm } from '@/hooks/useMultiStepForm'
import type { PublicConfig } from '@/types/assignment'

export interface StepProps {
  form: MultiStepForm
  config: PublicConfig
}
