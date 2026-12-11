import { Textarea } from '@/components/ui/textarea'
import { SUPPORT_OPTIONS } from '@/data/content'
import { cn } from '@/lib/utils'
import type { SupportType } from '@/types/assignment'
import { fieldAria, FormField } from './FormField'
import { SelectionCard } from './SelectionCard'
import type { StepProps } from './types'

function Counter({ value, max, min }: { value: string; max: number; min?: number }) {
  const length = value.trim().length
  return (
    <span
      className={cn(
        'pointer-events-none absolute right-3 bottom-2.5 font-mono text-[11px]',
        length > max ? 'text-rose-300' : min && length < min ? 'text-muted-foreground/70' : 'text-muted-foreground',
      )}
    >
      {length}/{max}
    </span>
  )
}

export function SupportRequirementsStep({ form }: StepProps) {
  const { data, errors, setField, touchField } = form

  const toggle = (value: SupportType) => {
    const next = data.supportTypes.includes(value)
      ? data.supportTypes.filter((v) => v !== value)
      : [...data.supportTypes, value]
    setField('supportTypes', next)
  }

  return (
    <div className="grid gap-6">
      <FormField
        id="supportTypes"
        label="Support Type"
        required
        asGroup
        error={errors.supportTypes}
        hint="Select all that apply."
      >
        <div role="group" aria-labelledby="supportTypes-label" className="grid gap-3 sm:grid-cols-2">
          {SUPPORT_OPTIONS.map((option) => (
            <SelectionCard
              key={option.value}
              role="checkbox"
              icon={option.icon}
              title={option.label}
              description={option.description}
              selected={data.supportTypes.includes(option.value)}
              invalid={Boolean(errors.supportTypes)}
              onToggle={() => toggle(option.value)}
            />
          ))}
        </div>
      </FormField>

      <FormField
        id="assignmentDescription"
        label="Assignment Description / Requirements"
        required
        error={errors.assignmentDescription}
        hint="Describe the task, word count, referencing style and where you’d like help."
      >
        <div className="relative">
          <Textarea
            {...fieldAria('assignmentDescription', errors.assignmentDescription, true)}
            rows={5}
            className="pb-7"
            placeholder="e.g. 2,500-word report analysing a company’s market position, Harvard referencing. I’d like guidance on structure and research sources…"
            value={data.assignmentDescription}
            maxLength={5000}
            onChange={(e) => setField('assignmentDescription', e.target.value)}
            onBlur={() => touchField('assignmentDescription')}
          />
          <Counter value={data.assignmentDescription} max={5000} min={20} />
        </div>
      </FormField>

      <FormField id="additionalNotes" label="Additional Notes" error={errors.additionalNotes}>
        <div className="relative">
          <Textarea
            {...fieldAria('additionalNotes', errors.additionalNotes)}
            rows={3}
            className="min-h-20 pb-7"
            placeholder="Anything else we should know? Preferred contact times, specific concerns…"
            value={data.additionalNotes}
            maxLength={2000}
            onChange={(e) => setField('additionalNotes', e.target.value)}
            onBlur={() => touchField('additionalNotes')}
          />
          <Counter value={data.additionalNotes} max={2000} />
        </div>
      </FormField>
    </div>
  )
}
