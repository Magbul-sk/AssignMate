import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { fetchPublicStats } from '@/services/requestService'
import type { PublicStats } from '@/types/assignment'

/** How often an open page re-checks the counter, so it also moves when other students submit. */
const REFRESH_EVERY_MS = 60_000

interface StatsState {
  /** null until the first answer arrives (or if the backend can't be reached). */
  stats: PublicStats | null
  /** Re-read the numbers now, e.g. straight after this visitor submits the form. */
  refresh: () => void
}

const StatsContext = createContext<StatsState>({ stats: null, refresh: () => undefined })

export function StatsProvider({ children }: { children: ReactNode }) {
  const [stats, setStats] = useState<PublicStats | null>(null)

  const refresh = useCallback(() => {
    fetchPublicStats()
      .then(setStats)
      .catch(() => undefined) // keep the last known numbers if the server is briefly unreachable
  }, [])

  useEffect(() => {
    refresh()
    const timer = window.setInterval(() => {
      if (!document.hidden) refresh()
    }, REFRESH_EVERY_MS)
    const onVisible = () => !document.hidden && refresh()
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [refresh])

  const value = useMemo(() => ({ stats, refresh }), [stats, refresh])
  return <StatsContext.Provider value={value}>{children}</StatsContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useStats() {
  return useContext(StatsContext)
}
