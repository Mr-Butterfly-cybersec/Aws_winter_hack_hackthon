import { useCallback, useRef, useState } from 'react'
import type { Language } from '../types/health'

interface SpeechRecognitionAlternativeLike {
  transcript: string
}

interface SpeechRecognitionResultLike {
  0: SpeechRecognitionAlternativeLike
  isFinal: boolean
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>
}

interface SpeechRecognitionLike {
  lang: string
  continuous: boolean
  interimResults: boolean
  onresult: ((e: SpeechRecognitionEventLike) => void) | null
  onerror: (() => void) | null
  onend: (() => void) | null
  start: () => void
  stop: () => void
}

declare global {
  interface Window {
    SpeechRecognition?: new () => SpeechRecognitionLike
    webkitSpeechRecognition?: new () => SpeechRecognitionLike
  }
}

const DEMO_SAMPLES: Record<Language, string[]> = {
  en: [
    'Dad took Telmisartan 40 mg at 8:05 AM, BP was 128/78.',
    'Mom needs Thyroid blood test next Monday morning.',
    'Priya reported mild fatigue and headache on cycle day 2.',
    'Bruno tick preventive given after breakfast.',
  ],
  hi: [
    'पापा ने सुबह 8 बजे BP की दवा ली, रीडिंग 128/78 थी।',
    'माँ का थायरॉइड टेस्ट अगले सोमवार सुबह कराना है।',
    'प्रिया को आज हल्की थकान और सिरदर्द महसूस हुआ।',
    'ब्रूनो को सुबह नाश्ते के बाद टिक की दवा दी गई।',
  ],
}

export function useSpeechInput(language: Language, onTranscript: (text: string, isDemoFallback: boolean) => void) {
  const [listening, setListening] = useState(false)
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null)
  const fallbackTimerRef = useRef<number | null>(null)

  const stop = useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop()
      } catch {
        // ignore
      }
      recognitionRef.current = null
    }
    if (fallbackTimerRef.current !== null) {
      window.clearTimeout(fallbackTimerRef.current)
      fallbackTimerRef.current = null
    }
    setListening(false)
  }, [])

  const start = useCallback(() => {
    if (listening) {
      stop()
      return
    }

    const SpeechCtor = window.SpeechRecognition || window.webkitSpeechRecognition
    if (SpeechCtor) {
      try {
        const rec = new SpeechCtor()
        rec.lang = language === 'hi' ? 'hi-IN' : 'en-IN'
        rec.continuous = false
        rec.interimResults = false
        rec.onresult = (event) => {
          const text = event.results?.[0]?.[0]?.transcript?.trim()
          if (text) onTranscript(text, false)
        }
        rec.onerror = () => {
          setListening(false)
        }
        rec.onend = () => {
          setListening(false)
        }
        recognitionRef.current = rec
        setListening(true)
        rec.start()
        return
      } catch {
        // fall through to demo transcript
      }
    }

    // Graceful demo fallback when browser SpeechRecognition is unavailable
    setListening(true)
    fallbackTimerRef.current = window.setTimeout(() => {
      const pool = DEMO_SAMPLES[language]
      const sample = pool[Math.floor(Math.random() * pool.length)]
      onTranscript(sample, true)
      setListening(false)
      fallbackTimerRef.current = null
    }, 1100)
  }, [language, listening, onTranscript, stop])

  return { listening, start, stop }
}
