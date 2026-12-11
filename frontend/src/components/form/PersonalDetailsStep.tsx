import { Mail, User } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { CountryCodeSelect } from './CountryCodeSelect'
import { errorId, fieldAria, FormField } from './FormField'
import type { StepProps } from './types'

export function PersonalDetailsStep({ form }: StepProps) {
  const { data, errors, setField, touchField } = form
  const phoneError = errors.countryCode ?? errors.whatsappNumber

  return (
    <div className="grid gap-5">
      <FormField id="fullName" label="Full Name" required error={errors.fullName}>
        <div className="relative">
          <User className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            {...fieldAria('fullName', errors.fullName)}
            className="pl-11"
            autoComplete="name"
            placeholder="e.g. Alex Morgan"
            value={data.fullName}
            maxLength={120}
            onChange={(e) => setField('fullName', e.target.value)}
            onBlur={() => touchField('fullName')}
          />
        </div>
      </FormField>

      <FormField
        id="email"
        label="Email Address"
        required
        error={errors.email}
        hint="We’ll send your confirmation and reference number here."
      >
        <div className="relative">
          <Mail className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            {...fieldAria('email', errors.email, true)}
            type="email"
            inputMode="email"
            autoComplete="email"
            className="pl-11"
            placeholder="you@university.ac.uk"
            value={data.email}
            maxLength={254}
            onChange={(e) => setField('email', e.target.value)}
            onBlur={() => touchField('email')}
          />
        </div>
      </FormField>

      <FormField
        id="whatsappNumber"
        label="WhatsApp Number"
        required
        error={phoneError}
        hint="Choose your country code, then enter your number without it."
      >
        <div className="grid grid-cols-[minmax(0,8.5rem)_1fr] gap-3">
          <CountryCodeSelect
            id="countryCode"
            value={data.countryCode}
            onChange={(dial) => setField('countryCode', dial)}
            invalid={Boolean(errors.countryCode)}
            describedBy={errors.countryCode ? errorId('whatsappNumber') : undefined}
          />
          <Input
            {...fieldAria('whatsappNumber', errors.whatsappNumber, true)}
            type="tel"
            inputMode="tel"
            autoComplete="tel-national"
            placeholder="7700 900123"
            value={data.whatsappNumber}
            maxLength={20}
            onChange={(e) => setField('whatsappNumber', e.target.value.replace(/[^\d\s\-()]/g, ''))}
            onBlur={() => touchField('whatsappNumber')}
          />
        </div>
      </FormField>
    </div>
  )
}
