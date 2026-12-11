import { createContext, type ReactNode, useContext, useEffect, useState } from 'react'
import { fetchPublicConfig } from '@/services/requestService'
import type { PublicConfig } from '@/types/assignment'
import { MAX_WEIGHTAGE, MIN_WEIGHTAGE } from '@/utils/pricing'

/** Safe defaults used until (or if) the backend config loads. No contact details are invented. */
export const FALLBACK_CONFIG: PublicConfig = {
  app_name: 'AssignMate',
  currency_code: null,
  currency_symbol: null,
  currency_confirmed: false,
  min_weightage: MIN_WEIGHTAGE,
  max_weightage: MAX_WEIGHTAGE,
  max_upload_size_mb: 10,
  max_upload_files: 5,
  max_total_upload_mb: 50,
  allowed_file_types: ['.doc', '.docx', '.pdf'],
  whatsapp_number: null,
  contact_email: null,
  support_types: {
    assignment_guidance: 'Assignment Guidance',
    research_support: 'Research Support',
    proofreading: 'Proofreading',
    referencing_support: 'Referencing Support',
    tutoring: 'Tutoring',
    other: 'Other',
  },
  project_types: { individual: 'Individual Project', group: 'Group Project' },
}

interface ConfigState {
  config: PublicConfig
  status: 'loading' | 'ready' | 'offline'
}

const ConfigContext = createContext<ConfigState>({ config: FALLBACK_CONFIG, status: 'loading' })

export function ConfigProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<ConfigState>({ config: FALLBACK_CONFIG, status: 'loading' })

  useEffect(() => {
    const controller = new AbortController()
    fetchPublicConfig(controller.signal)
      .then((config) => setState({ config, status: 'ready' }))
      .catch(() => {
        if (!controller.signal.aborted) setState({ config: FALLBACK_CONFIG, status: 'offline' })
      })
    return () => controller.abort()
  }, [])

  return <ConfigContext.Provider value={state}>{children}</ConfigContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useConfig() {
  return useContext(ConfigContext)
}
