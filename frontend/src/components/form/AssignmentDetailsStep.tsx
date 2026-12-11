import { User, Users } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { PROJECT_TYPE_OPTIONS } from '@/data/content'
import { addDaysIso, MAX_DEADLINE_AHEAD_DAYS, todayIso } from '@/utils/validation'
import { fieldAria, FormField } from './FormField'
import { PriceEstimate } from './PriceEstimate'
import { SelectionCard } from './SelectionCard'
import type { StepProps } from './types'

const PROJECT_ICONS = { individual: User, group: Users } as const

export function AssignmentDetailsStep({ form }: StepProps) {
  const { data, errors, setField, touchField } = form

  return (
    <div className="grid gap-5">
      <div className="grid gap-5 sm:grid-cols-2">
        <FormField id="subject" label="Subject / Module Name" required error={errors.subject}>
          <Input
            {...fieldAria('subject', errors.subject)}
            placeholder="e.g. Business Analytics"
            value={data.subject}
            maxLength={150}
            onChange={(e) => setField('subject', e.target.value)}
            onBlur={() => touchField('subject')}
          />
        </FormField>
        <FormField id="assignmentTitle" label="Assignment Title" error={errors.assignmentTitle}>
          <Input
            {...fieldAria('assignmentTitle', errors.assignmentTitle)}
            placeholder="e.g. Market Analysis Report"
            value={data.assignmentTitle}
            maxLength={200}
            onChange={(e) => setField('assignmentTitle', e.target.value)}
            onBlur={() => touchField('assignmentTitle')}
          />
        </FormField>
      </div>

      <div className="grid gap-5 sm:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] sm:items-start">
        <FormField
          id="weightage"
          label="Assignment Weightage"
          required
          error={errors.weightage}
          hint="What percentage of your module grade is this worth? (1–100)"
        >
          <div className="relative">
            <Input
              {...fieldAria('weightage', errors.weightage, true)}
              type="number"
              inputMode="numeric"
              min={1}
              max={100}
              step={1}
              placeholder="40"
              className="pr-10 font-mono text-lg"
              value={data.weightage}
              onChange={(e) => setField('weightage', e.target.value.replace(/[^\d]/g, '').slice(0, 3))}
              onBlur={() => touchField('weightage')}
            />
            <span className="pointer-events-none absolute top-1/2 right-4 -translate-y-1/2 font-semibold text-muted-foreground">
              %
            </span>
          </div>
        </FormField>
        <PriceEstimate weightage={data.weightage} className="sm:mt-7" />
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <FormField id="submissionDate" label="Submission Date" required error={errors.submissionDate}>
          <Input
            {...fieldAria('submissionDate', errors.submissionDate)}
            type="date"
            min={todayIso()}
            max={addDaysIso(MAX_DEADLINE_AHEAD_DAYS)}
            value={data.submissionDate}
            onChange={(e) => setField('submissionDate', e.target.value)}
            onBlur={() => touchField('submissionDate')}
          />
        </FormField>
        <FormField id="submissionTime" label="Submission Time" required error={errors.submissionTime}>
          <Input
            {...fieldAria('submissionTime', errors.submissionTime)}
            type="time"
            value={data.submissionTime}
            onChange={(e) => setField('submissionTime', e.target.value)}
            onBlur={() => touchField('submissionTime')}
          />
        </FormField>
      </div>

      <FormField id="projectType" label="Project Type" required error={errors.projectType} asGroup>
        <div
          role="radiogroup"
          aria-labelledby="projectType-label"
          aria-invalid={errors.projectType ? true : undefined}
          className="grid gap-3 sm:grid-cols-2"
        >
          {PROJECT_TYPE_OPTIONS.map((option) => (
            <SelectionCard
              key={option.value}
              role="radio"
              compact
              icon={PROJECT_ICONS[option.value]}
              title={option.label}
              description={option.description}
              selected={data.projectType === option.value}
              invalid={Boolean(errors.projectType)}
              onToggle={() => setField('projectType', option.value)}
            />
          ))}
        </div>
      </FormField>
    </div>
  )
}
