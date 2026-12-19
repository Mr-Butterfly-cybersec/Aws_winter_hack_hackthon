import { useEffect, useState } from 'react'
import type { FontChoice, Language, TextSizeChoice, ThemeMode } from '../types/health'

interface PreferencesState {
  theme: ThemeMode
  font: FontChoice
  textSize: TextSizeChoice
  language: Language
}

const STORAGE_KEY = 'ash_preferences_v1'

const DEFAULT_PREFS: PreferencesState = {
  theme: 'light',
  font: 'editorial',
  textSize: 'md',
  language: 'en',
}

export function usePreferences() {
  const [prefs, setPrefs] = useState<PreferencesState>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY)
      if (!raw) return DEFAULT_PREFS
      return { ...DEFAULT_PREFS, ...JSON.parse(raw) }
    } catch {
      return DEFAULT_PREFS
    }
  })

  useEffect(() => {
    const root = document.documentElement
    root.setAttribute('data-theme', prefs.theme)
    root.setAttribute('data-font', prefs.font)
    root.setAttribute('data-size', prefs.textSize)
    root.setAttribute('lang', prefs.language)
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs))
    } catch {
      // ignore storage errors
    }
  }, [prefs])

  return {
    ...prefs,
    setTheme: (theme: ThemeMode) => setPrefs((p) => ({ ...p, theme })),
    setFont: (font: FontChoice) => setPrefs((p) => ({ ...p, font })),
    setTextSize: (textSize: TextSizeChoice) => setPrefs((p) => ({ ...p, textSize })),
    setLanguage: (language: Language) => setPrefs((p) => ({ ...p, language })),
  }
}
