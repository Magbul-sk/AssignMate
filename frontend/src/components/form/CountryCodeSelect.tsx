import { Check, ChevronsUpDown } from 'lucide-react'
import { useState } from 'react'
import { Command, CommandEmpty, CommandInput, CommandItem, CommandList } from '@/components/ui/command'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { COUNTRIES, findCountryByDial } from '@/data/countries'
import { cn } from '@/lib/utils'

interface CountryCodeSelectProps {
  id: string
  value: string
  onChange: (dial: string) => void
  invalid?: boolean
  describedBy?: string
}

export function CountryCodeSelect({ id, value, onChange, invalid, describedBy }: CountryCodeSelectProps) {
  const [open, setOpen] = useState(false)
  const [iso, setIso] = useState(() => findCountryByDial(value)?.iso)
  const selected = COUNTRIES.find((c) => c.iso === iso && c.dial === value) ?? findCountryByDial(value)

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          id={id}
          type="button"
          role="combobox"
          aria-expanded={open}
          aria-invalid={invalid || undefined}
          aria-describedby={describedBy}
          aria-label={selected ? `Country code ${selected.dial}, ${selected.name}` : 'Choose country code'}
          className={cn(
            'flex h-12 w-full items-center justify-between gap-2 rounded-xl border border-input bg-white/[0.035] px-3.5 text-left text-[15px] transition-[border-color,box-shadow] outline-none',
            'hover:border-white/20 focus-visible:border-electric/70 focus-visible:ring-4 focus-visible:ring-electric/15',
            invalid && 'border-destructive/70',
          )}
        >
          <span className="flex min-w-0 items-center gap-2">
            {selected && (
              <span className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-bold tracking-wide text-muted-foreground">
                {selected.iso}
              </span>
            )}
            <span className="font-medium text-white">{value || 'Code'}</span>
          </span>
          <ChevronsUpDown className="size-4 shrink-0 text-muted-foreground" />
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-72 p-0">
        <Command
          filter={(itemValue, search) => (itemValue.toLowerCase().includes(search.toLowerCase().trim()) ? 1 : 0)}
        >
          <CommandInput placeholder="Search country or code…" />
          <CommandList>
            <CommandEmpty>No country found.</CommandEmpty>
            {COUNTRIES.map((country) => {
              const isSelected = selected?.iso === country.iso
              return (
                <CommandItem
                  key={country.iso}
                  value={`${country.name} ${country.dial} ${country.iso}`}
                  onSelect={() => {
                    setIso(country.iso)
                    onChange(country.dial)
                    setOpen(false)
                  }}
                >
                  <span className="w-7 text-[10px] font-bold text-muted-foreground">{country.iso}</span>
                  <span className="flex-1 truncate">{country.name}</span>
                  <span className="font-mono text-xs text-muted-foreground">{country.dial}</span>
                  <Check className={cn('size-4 text-electric', isSelected ? 'opacity-100' : 'opacity-0')} />
                </CommandItem>
              )
            })}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
}
