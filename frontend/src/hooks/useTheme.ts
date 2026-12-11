import { useCallback, useEffect, useState } from 'react'

export type Theme = 'light' | 'dark'

const STORAGE_KEY = 'assignmate-theme'

function currentTheme(): Theme {
  return document.documentElement.classList.contains('dark') ? 'dark' : 'light'
}

function apply(theme: Theme) {
  document.documentElement.classList.toggle('dark', theme === 'dark')
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#161d22' : '#ffffff')
}

/**
 * Light/dark mode. index.html applies the saved choice (or the device setting) before the first paint;
 * this hook reads it, switches it and remembers the visitor's choice.
 */
export function useTheme() {
  const [theme, setTheme] = useState<Theme>(currentTheme)

  // Until the visitor picks one, follow the device if its setting changes.
  useEffect(() => {
    const query = window.matchMedia('(prefers-color-scheme: dark)')
    const onChange = () => {
      if (localStorage.getItem(STORAGE_KEY)) return
      const next: Theme = query.matches ? 'dark' : 'light'
      apply(next)
      setTheme(next)
    }
    query.addEventListener('change', onChange)
    return () => query.removeEventListener('change', onChange)
  }, [])

  const toggle = useCallback(() => {
    const next: Theme = currentTheme() === 'dark' ? 'light' : 'dark'
    apply(next)
    setTheme(next)
    try {
      localStorage.setItem(STORAGE_KEY, next)
    } catch {
      /* private mode: the choice just isn't remembered */
    }
  }, [])

  return { theme, toggle }
}
