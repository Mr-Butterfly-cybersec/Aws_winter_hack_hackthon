import { useEffect, useRef, useState } from 'react'
import {
  AlertTriangle,
  Bell,
  Check,
  Droplets,
  ExternalLink,
  HeartPulse,
  Leaf,
  Loader2,
  LocateFixed,
  Minus,
  Play,
  Plus,
  Search,
  ShieldCheck,
  ShoppingBag,
  Snowflake,
  Square,
  Sun,
  ThermometerSnowflake,
  Trash2,
  Wind,
} from 'lucide-react'
import { Badge, Button, Input, SurfaceCard } from '../ui/primitives'
import { MemberAvatar } from '../ui/MemberAvatar'
import {
  ASHWINI_CARE_PILLARS,
  WINTER_ESSENTIALS,
  WINTER_YOGA_LIBRARY,
} from '../../data/ashwiniCare'
import {
  buildMedicineBuyLinks,
  buildPollutionAlerts,
  evaluateWeatherRisks,
  fetchLiveWeatherAndAqi,
  geocodeCity,
  type LiveWeatherSnapshot,
} from '../../services/weather'
import { cn, uid } from '../../lib/utils'
import type {
  AppSection,
  Condition,
  FamilyMember,
  Language,
  MedicalRecord,
  Medicine,
  VitalPoint,
} from '../../types/health'

interface WinterSpecialViewProps {
  language: Language
  members: FamilyMember[]
  conditions: Condition[]
  medicines: Medicine[]
  records: MedicalRecord[]
  vitalsMap: Record<string, VitalPoint[]>
  liveWeather: LiveWeatherSnapshot | null
  snowEnabled?: boolean
  onToggleSnow?: () => void
  onWeatherChange: (snapshot: LiveWeatherSnapshot) => void
  onNavigate: (section: AppSection) => void
  onOpenEmergency: (memberId: string) => void
  onSendWinterAdvisory: (title: string, message: string, urgent?: boolean) => void
}

interface WinterTask {
  id: string
  labelEn: string
  labelHi: string
  done: boolean
  custom?: boolean
}

type WinterTab = 'overview' | 'ashwini' | 'yoga' | 'buy'

const CHECKLIST_KEY = 'ash_winter_checklist_v1'
const HYDRATION_KEY = 'ash_winter_hydration_v1'
const AQI_KEY = 'ash_winter_aqi_v1'
const CITY_KEY = 'ash_winter_city_v1'

const DEFAULT_TASKS: WinterTask[] = [
  {
    id: 'wt-flu',
    labelEn: 'Check seasonal flu / pneumonia vaccine status (especially elders & kids)',
    labelHi: 'मौसमी फ्लू / निमोनिया वैक्सीन की जाँच करें (विशेषकर बुज़ुर्ग व बच्चे)',
    done: false,
  },
  {
    id: 'wt-vitd',
    labelEn: '15–20 min midday sunlight window (11:00 AM – 2:00 PM) for Vitamin D',
    labelHi: 'विटामिन D के लिए 15–20 मिनट धूप लें (सुबह 11 – दोपहर 2 बजे)',
    done: false,
  },
  {
    id: 'wt-layers',
    labelEn: 'Wear layered warm clothing & cover nose/mouth in cold morning fog',
    labelHi: 'सुबह की ठंड व कोहरे में गर्म परतें पहनें और नाक-मुँह ढँकें',
    done: false,
  },
  {
    id: 'wt-bp',
    labelEn: 'Check morning BP & blood sugar (cold weather can raise readings)',
    labelHi: 'सुबह BP व शुगर जाँचें (ठंड में मान बढ़ सकते हैं)',
    done: false,
  },
  {
    id: 'wt-skin',
    labelEn: 'Apply moisturizer & use gentle lukewarm water to protect dry skin',
    labelHi: 'रूखी त्वचा से बचाव के लिए मॉइस्चराइज़र और गुनगुने पानी का उपयोग करें',
    done: false,
  },
  {
    id: 'wt-vent',
    labelEn: 'Keep room ventilation safe when using heaters, blowers, or sigri',
    labelHi: 'हीटर, ब्लोअर या सिगड़ी चलाते समय कमरे में वेंटिलेशन सुरक्षित रखें',
    done: false,
  },
]

const AQI_PRESETS = [
  { label: 'Good', labelHi: 'अच्छा', value: 45 },
  { label: 'Moderate', labelHi: 'मध्यम', value: 120 },
  { label: 'Poor', labelHi: 'खराब', value: 240 },
  { label: 'Severe', labelHi: 'गंभीर', value: 410 },
]

function loadTasks(hasPet: boolean): WinterTask[] {
  try {
    const raw = localStorage.getItem(CHECKLIST_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      if (Array.isArray(parsed) && parsed.length > 0) return parsed
    }
  } catch {
    // ignore
  }
  const list = [...DEFAULT_TASKS]
  if (hasPet) {
    list.push({
      id: 'wt-pet',
      labelEn: 'Keep pet paws dry/warm & provide an insulated sleeping blanket',
      labelHi: 'पालतू जानवर के पंजे सूखे/गर्म रखें और गर्म कंबल दें',
      done: false,
    })
  }
  return list
}

function loadHydration() {
  const today = new Date().toISOString().slice(0, 10)
  try {
    const raw = localStorage.getItem(HYDRATION_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      if (parsed && parsed.date === today) {
        return {
          date: today,
          count: Math.max(0, Number(parsed.count) || 0),
          goal: Math.min(16, Math.max(4, Number(parsed.goal) || 8)),
        }
      }
    }
  } catch {
    // ignore
  }
  return { date: today, count: 0, goal: 8 }
}

function translateAqiCategory(cat: string | undefined, hi: boolean): string {
  if (!cat) return ''
  if (!hi) return cat
  const map: Record<string, string> = {
    Good: 'अच्छा',
    Satisfactory: 'संतोषजनक',
    Moderate: 'मध्यम',
    Poor: 'खराब',
    'Very Poor': 'बहुत खराब',
    Severe: 'गंभीर',
  }
  return map[cat] || cat
}

export function WinterSpecialView({
  language,
  members,
  conditions,
  medicines,
  records,
  vitalsMap,
  liveWeather,
  snowEnabled = true,
  onToggleSnow,
  onWeatherChange,
  onNavigate,
  onOpenEmergency,
  onSendWinterAdvisory,
}: WinterSpecialViewProps) {
  const hi = language === 'hi'
  const hasPet = members.some((m) => m.relation === 'pet')

  const [tab, setTab] = useState<WinterTab>('overview')
  const [cityQuery, setCityQuery] = useState(() => {
    try {
      return localStorage.getItem(CITY_KEY) || 'New Delhi'
    } catch {
      return 'New Delhi'
    }
  })
  const [weatherLoading, setWeatherLoading] = useState(false)
  const [weatherError, setWeatherError] = useState('')
  const [autoAlertSentKey, setAutoAlertSentKey] = useState('')

  const [tasks, setTasks] = useState<WinterTask[]>(() => loadTasks(hasPet))
  const [newTaskText, setNewTaskText] = useState('')
  const [hydration, setHydration] = useState(() => loadHydration())
  const [manualAqi, setManualAqi] = useState<number>(() => {
    try {
      const saved = Number(localStorage.getItem(AQI_KEY))
      if (Number.isFinite(saved) && saved >= 0 && saved <= 500) return saved
    } catch {
      // ignore
    }
    return 140
  })

  const [buyQuery, setBuyQuery] = useState('')

  // Guided breathing timer (4s inhale / 6s exhale)
  const [breathingActive, setBreathingActive] = useState(false)
  const [breathTick, setBreathTick] = useState(0)
  const breathTimerRef = useRef<number | null>(null)

  useEffect(() => {
    if (!breathingActive) {
      if (breathTimerRef.current !== null) {
        window.clearInterval(breathTimerRef.current)
        breathTimerRef.current = null
      }
      return
    }
    breathTimerRef.current = window.setInterval(() => {
      setBreathTick((t) => (t + 1) % 10)
    }, 1000)
    return () => {
      if (breathTimerRef.current !== null) window.clearInterval(breathTimerRef.current)
    }
  }, [breathingActive])

  const isInhale = breathTick < 4
  const breathCountdown = isInhale ? 4 - breathTick : 10 - breathTick

  useEffect(() => {
    if (liveWeather?.city) {
      setCityQuery(liveWeather.city)
    }
  }, [liveWeather?.city])

  useEffect(() => {
    try {
      localStorage.setItem(CHECKLIST_KEY, JSON.stringify(tasks))
    } catch {
      // ignore
    }
  }, [tasks])

  useEffect(() => {
    try {
      localStorage.setItem(HYDRATION_KEY, JSON.stringify(hydration))
    } catch {
      // ignore
    }
  }, [hydration])

  useEffect(() => {
    try {
      localStorage.setItem(AQI_KEY, String(manualAqi))
    } catch {
      // ignore
    }
  }, [manualAqi])

  const effectiveAqi = liveWeather?.usAqi ?? manualAqi
  const weatherRisk = evaluateWeatherRisks(liveWeather, manualAqi)
  const pollutantAlerts = buildPollutionAlerts(liveWeather)

  const riskEntries = members
    .map((m) => {
      const notes: string[] = []
      const mConds = conditions.filter((c) => c.memberId === m.id && c.status !== 'Resolved')
      const hasResp = mConds.some((c) =>
        /asthma|copd|lung|bronch|pneumon|respirat|breath|sinus|cold/i.test(c.name)
      )
      if (m.criticalCare) {
        notes.push(hi ? 'क्रिटिकल केयर: सख्त निगरानी आवश्यक' : 'Critical Care: strict monitoring active')
      }
      if (m.isSenior || m.priority || m.age >= 60) {
        notes.push(hi ? 'बुज़ुर्ग प्राथमिकता: BP व ठंड/प्रदूषण से बचाव' : 'Senior priority: morning BP, warmth & pollution protection')
      }
      if (m.relation === 'pet') {
        notes.push(
          weatherRisk.coldFlag
            ? hi
              ? 'ठंड अलर्ट — पालतू के लिए गर्म बिस्तर व सूखे पंजे'
              : 'Cold alert — warm bedding, coat & dry paws'
            : hi
            ? 'पालतू: कंबल व पंजे की देखभाल'
            : 'Pet: warm bedding & paw care'
        )
      }
      if (hasResp) {
        notes.push(
          weatherRisk.coldFlag || weatherRisk.poorAqiFlag
            ? hi
              ? 'श्वसन अलर्ट — कोहरे/प्रदूषण से बचें, इन्हेलर पास रखें'
              : 'Respiratory alert — avoid cold air/smog, keep inhaler ready'
            : hi
            ? 'श्वसन देखभाल: सुबह के कोहरे में N95 मास्क'
            : 'Respiratory watch: wear N95 in morning fog'
        )
      }
      if (mConds.some((c) => /bp|hyper|heart|cardio|diabet|arthritis|joint/i.test(c.name))) {
        notes.push(hi ? 'हृदय/जोड़: नियमित दवा व सुबह BP जाँच' : 'Heart/BP/Joint watch: track morning readings')
      }
      const lowVitD = records.some(
        (r) =>
          r.memberId === m.id &&
          (r.markers || []).some((mk) => /vitamin\s*d/i.test(mk.name) && mk.status === 'low')
      )
      if (lowVitD) {
        notes.push(hi ? 'रिपोर्ट में विटामिन D कम — धूप व डॉक्टर सलाह' : 'Low Vitamin D in saved lab report')
      }
      const latestVital = (vitalsMap[m.id] || []).slice(-1)[0]
      if (latestVital?.systolic && latestVital.systolic >= 140) {
        notes.push(
          hi
            ? `हालिया BP अधिक (${latestVital.systolic}/${latestVital.diastolic ?? '—'})`
            : `Recent high BP (${latestVital.systolic}/${latestVital.diastolic ?? '—'})`
        )
      }
      return {
        member: m,
        notes,
        urgent: Boolean(m.criticalCare || (hasResp && (weatherRisk.coldFlag || weatherRisk.poorAqiFlag))),
      }
    })
    .filter((entry) => entry.notes.length > 0)

  const checkWeatherByCity = async (overrideCity?: string) => {
    const target = (overrideCity ?? cityQuery).trim()
    if (!target) return
    setWeatherLoading(true)
    setWeatherError('')
    try {
      const geo = await geocodeCity(target)
      const snap = await fetchLiveWeatherAndAqi({
        latitude: geo.latitude,
        longitude: geo.longitude,
        city: geo.name,
        country: geo.country,
      })
      onWeatherChange(snap)
      if (snap.usAqi !== undefined) setManualAqi(snap.usAqi)
      try {
        localStorage.setItem(CITY_KEY, geo.name)
      } catch {
        // ignore
      }
      const evaluated = evaluateWeatherRisks(snap, snap.usAqi ?? manualAqi)
      const hasAtRisk = members.some(
        (m) =>
          m.criticalCare ||
          m.isSenior ||
          m.relation === 'pet' ||
          conditions.some(
            (c) =>
              c.memberId === m.id &&
              c.status !== 'Resolved' &&
              /asthma|copd|lung|bronch|respirat|heart|cardiac/i.test(c.name)
          )
      )
      const snapKey = `${snap.city}-${Math.round(snap.temperatureC)}-${snap.usAqi ?? ''}-${evaluated.severity}`
      if (hasAtRisk && (evaluated.coldFlag || evaluated.poorAqiFlag) && autoAlertSentKey !== snapKey) {
        setAutoAlertSentKey(snapKey)
        onSendWinterAdvisory(
          `${snap.city}: ${snap.temperatureC}°C${snap.usAqi !== undefined ? ` · AQI ${snap.usAqi}` : ''}`,
          hi ? evaluated.headlineHi : evaluated.headlineEn,
          evaluated.severity === 'critical'
        )
      }
    } catch (err) {
      setWeatherError(
        err instanceof Error
          ? err.message
          : hi
          ? 'लाइव मौसम प्राप्त नहीं हो सका।'
          : 'Could not fetch live weather.'
      )
    } finally {
      setWeatherLoading(false)
    }
  }

  const checkWeatherByGps = () => {
    if (!navigator.geolocation) {
      setWeatherError(
        hi
          ? 'यह ब्राउज़र GPS लोकेशन का समर्थन नहीं करता।'
          : 'Geolocation is not supported in this browser.'
      )
      return
    }
    setWeatherLoading(true)
    setWeatherError('')
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const snap = await fetchLiveWeatherAndAqi({
            latitude: pos.coords.latitude,
            longitude: pos.coords.longitude,
            city: hi ? 'आपका स्थान' : 'Your location',
          })
          onWeatherChange(snap)
          if (snap.usAqi !== undefined) setManualAqi(snap.usAqi)
        } catch (err) {
          setWeatherError(
            err instanceof Error ? err.message : hi ? 'मौसम डेटा नहीं मिल सका।' : 'Weather fetch failed.'
          )
        } finally {
          setWeatherLoading(false)
        }
      },
      () => {
        setWeatherLoading(false)
        setWeatherError(
          hi
            ? 'लोकेशन अनुमति अस्वीकार। कृपया शहर का नाम लिखें।'
            : 'Location permission denied. Type a city name instead.'
        )
      },
      { timeout: 8000 }
    )
  }

  const completedCount = tasks.filter((item) => item.done).length
  const progressPct = tasks.length > 0 ? Math.round((completedCount / tasks.length) * 100) : 0
  const hydrationPct = Math.min(100, Math.round((hydration.count / hydration.goal) * 100))

  const handleAddTask = (e: React.FormEvent) => {
    e.preventDefault()
    const clean = newTaskText.trim()
    if (!clean) return
    setTasks((prev) => [
      ...prev,
      { id: uid('wt'), labelEn: clean, labelHi: clean, done: false, custom: true },
    ])
    setNewTaskText('')
  }

  const tabs: Array<{ id: WinterTab; labelEn: string; labelHi: string; icon: typeof Snowflake }> = [
    { id: 'overview', labelEn: 'Weather & Care', labelHi: 'मौसम व देखभाल', icon: Snowflake },
    { id: 'ashwini', labelEn: 'Ashwini Care', labelHi: 'अश्विनी आयुर्वेद', icon: Leaf },
    { id: 'yoga', labelEn: 'Yoga & Breathing', labelHi: 'योग व प्राणायाम', icon: Sun },
    { id: 'buy', labelEn: 'Direct Buy', labelHi: 'ऑनलाइन खरीदें', icon: ShoppingBag },
  ]

  const activeMedsForBuy = medicines.filter((m) => m.active)
  const customBuyLinks = buyQuery.trim() ? buildMedicineBuyLinks(buyQuery) : null

  const cpcbPollutantRows = liveWeather?.pollutants
    ? [
        { label: 'PM2.5', val: liveWeather.pollutants.pm25?.avg, max: liveWeather.pollutants.pm25?.max },
        { label: 'PM10', val: liveWeather.pollutants.pm10?.avg, max: liveWeather.pollutants.pm10?.max },
        { label: 'NO₂', val: liveWeather.pollutants.no2?.avg, max: liveWeather.pollutants.no2?.max },
        { label: 'O₃', val: liveWeather.pollutants.ozone?.avg, max: liveWeather.pollutants.ozone?.max },
        { label: 'SO₂', val: liveWeather.pollutants.so2?.avg, max: liveWeather.pollutants.so2?.max },
        { label: 'CO', val: liveWeather.pollutants.co?.avg, max: liveWeather.pollutants.co?.max },
        { label: 'NH₃', val: liveWeather.pollutants.nh3?.avg, max: liveWeather.pollutants.nh3?.max },
      ].filter((r) => r.val !== undefined)
    : []

  const severityLabel =
    weatherRisk.severity === 'critical'
      ? hi
        ? 'गंभीर अलर्ट'
        : 'Alert'
      : weatherRisk.severity === 'caution'
      ? hi
        ? 'सावधानी'
        : 'Caution'
      : hi
      ? 'अनुकूल'
      : 'Comfortable'

  return (
    <div className="panel-enter grid min-w-0 gap-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--color-border)] pb-5">
        <div>
          <div className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-[var(--color-control-bg)] px-3 py-1 text-[12px] font-medium text-[var(--color-muted-text)]">
            <Snowflake className="h-3.5 w-3.5" />
            {hi ? 'मौसमी देखभाल · Open-Meteo + CPCB लाइव' : 'Seasonal Care · Open-Meteo + CPCB Live'}
          </div>
          <h1 className="font-editorial text-[36px] leading-[40px] text-[var(--color-text)] sm:text-[42px] sm:leading-[46.2px]">
            {hi ? 'विंटर स्पेशल' : 'Winter Special'}
          </h1>
          <p className="mt-2 max-w-[65ch] text-[14px] text-[var(--color-muted-text)]">
            {hi
              ? 'लाइव मौसम व CPCB प्रदूषण अलर्ट, श्वसन/बुज़ुर्ग/पालतू सुरक्षा, अश्विनी आयुर्वेद, योग और दवाओं की सीधी खरीद।'
              : 'Live weather & CPCB pollution alerts, Critical Care triggers, Ashwini Care (Ayurveda), guided Yoga, and direct online pharmacy ordering.'}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {onToggleSnow && (
            <Button
              variant={snowEnabled ? 'primary' : 'secondary'}
              size="sm"
              onClick={onToggleSnow}
              aria-pressed={snowEnabled}
            >
              <Snowflake className="h-3.5 w-3.5" />
              {snowEnabled
                ? hi
                  ? 'बर्फ़: चालू'
                  : 'Snow: On'
                : hi
                ? 'बर्फ़: बंद'
                : 'Snow: Off'}
            </Button>
          )}
          <Button variant="secondary" size="sm" onClick={() => onNavigate('critical')}>
            <HeartPulse className="h-3.5 w-3.5" />
            {hi ? 'क्रिटिकल केयर' : 'Critical Care'}
          </Button>
          <Button
            variant="urgent"
            size="sm"
            onClick={() => onOpenEmergency(members[0]?.id || '')}
          >
            <AlertTriangle className="h-3.5 w-3.5" />
            {hi ? 'इमरजेंसी' : 'Emergency'}
          </Button>
        </div>
      </div>

      {/* Sub-navigation pills */}
      <div className="flex flex-wrap gap-2">
        {tabs.map((item) => {
          const Icon = item.icon
          const active = tab === item.id
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-[13px] font-medium cursor-pointer transition-colors',
                active
                  ? 'bg-[var(--color-accent)] text-[var(--color-on-accent)] shadow-[var(--shadow-control)]'
                  : 'bg-[var(--color-control-bg)] text-[var(--color-muted-text)] hover:bg-[var(--color-control-hover)] hover:text-[var(--color-text)]'
              )}
            >
              <Icon className="h-3.5 w-3.5" />
              {hi ? item.labelHi : item.labelEn}
            </button>
          )
        })}
      </div>

      {/* ================= TAB 1: LIVE WEATHER, CPCB POLLUTION & CHECKLIST ================= */}
      {tab === 'overview' && (
        <div className="grid min-w-0 gap-6">
          <SurfaceCard className="p-5 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="flex h-10 w-10 items-center justify-center rounded-[12px] bg-[var(--color-control-bg)] text-[var(--color-text)]">
                  <ThermometerSnowflake className="h-5 w-5" />
                </span>
                <div>
                  <h2 className="font-editorial text-[22px] leading-[28px] text-[var(--color-text)]">
                    {hi ? 'लाइव मौसम व वायु गुणवत्ता' : 'Live weather & air quality'}
                  </h2>
                  <p className="text-[12px] text-[var(--color-muted-text)]">
                    {liveWeather
                      ? `${liveWeather.city}${liveWeather.country ? `, ${liveWeather.country}` : ''} · ${hi ? 'अपडेट:' : 'Updated'} ${liveWeather.fetchedAt}${liveWeather.aqiSource ? ` · ${liveWeather.aqiSource}` : ''}`
                      : hi
                      ? 'Open-Meteo + CPCB इंडिया API (निःशुल्क, बिना API कुंजी)'
                      : 'Powered by Open-Meteo + CPCB India (api.dharun.dev)'}
                  </p>
                </div>
              </div>
              <Badge
                tone={
                  weatherRisk.severity === 'critical'
                    ? 'urgent'
                    : weatherRisk.severity === 'caution'
                    ? 'neutral'
                    : 'olive'
                }
              >
                {severityLabel}
              </Badge>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault()
                checkWeatherByCity()
              }}
              className="mt-4 flex flex-wrap gap-2"
            >
              <Input
                value={cityQuery}
                onChange={(e) => setCityQuery(e.target.value)}
                placeholder={
                  hi
                    ? 'शहर लिखें (जैसे: New Delhi, Jaipur, Lucknow)'
                    : 'City e.g. New Delhi, Jaipur, Shimla, Lucknow'
                }
                className="min-w-[200px] flex-1"
              />
              <Button variant="primary" type="submit" disabled={weatherLoading}>
                {weatherLoading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Search className="h-4 w-4" />
                )}
                {hi ? 'लाइव डेटा लाएँ' : 'Fetch live'}
              </Button>
              <Button
                variant="secondary"
                type="button"
                onClick={checkWeatherByGps}
                disabled={weatherLoading}
              >
                <LocateFixed className="h-4 w-4" />
                GPS
              </Button>
            </form>

            {weatherError && (
              <p className="mt-3 rounded-[12px] bg-[var(--color-urgent-soft)] px-3.5 py-2 text-[13px] text-[var(--color-urgent)]">
                {weatherError}
              </p>
            )}

            {liveWeather && (
              <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-[14px] bg-[var(--color-control-bg)] p-3.5">
                  <div className="text-[11.5px] text-[var(--color-muted-text)]">
                    {hi ? 'तापमान' : 'Temperature'}
                  </div>
                  <div className="font-editorial mt-1 text-[28px] leading-[30px] tabular-nums text-[var(--color-text)]">
                    {liveWeather.temperatureC}°C
                  </div>
                  <div className="mt-0.5 text-[12px] text-[var(--color-muted-text)]">
                    {hi
                      ? `महसूस ${liveWeather.apparentTemperatureC}°C · ${liveWeather.weatherLabelHi}`
                      : `Feels ${liveWeather.apparentTemperatureC}°C · ${liveWeather.weatherLabel}`}
                  </div>
                </div>
                <div className="rounded-[14px] bg-[var(--color-control-bg)] p-3.5">
                  <div className="text-[11.5px] text-[var(--color-muted-text)]">
                    {hi ? 'आज न्यूनतम / अधिकतम' : 'Min / Max today'}
                  </div>
                  <div className="font-editorial mt-1 text-[28px] leading-[30px] tabular-nums text-[var(--color-text)]">
                    {liveWeather.minTempC ?? '—'}° / {liveWeather.maxTempC ?? '—'}°
                  </div>
                  <div className="mt-0.5 text-[12px] text-[var(--color-muted-text)]">
                    {hi ? 'नमी' : 'Humidity'} {liveWeather.humidityPct}%
                  </div>
                </div>
                <div className="rounded-[14px] bg-[var(--color-control-bg)] p-3.5">
                  <div className="text-[11.5px] text-[var(--color-muted-text)]">
                    {hi ? 'हवा की गति' : 'Wind speed'}
                  </div>
                  <div className="font-editorial mt-1 text-[28px] leading-[30px] tabular-nums text-[var(--color-text)]">
                    {liveWeather.windKmh} <span className="text-[14px]">km/h</span>
                  </div>
                  <div className="mt-0.5 text-[12px] text-[var(--color-muted-text)]">
                    {weatherRisk.fogFlag
                      ? hi
                        ? 'कोहरा / नम ठंड'
                        : 'Fog / damp chill'
                      : hi
                      ? 'सामान्य हवा'
                      : 'Steady wind'}
                  </div>
                </div>
                <div className="rounded-[14px] bg-[var(--color-control-bg)] p-3.5">
                  <div className="text-[11.5px] text-[var(--color-muted-text)]">
                    {hi ? 'वायु गुणवत्ता (AQI)' : 'Air quality (AQI)'}
                  </div>
                  <div className="font-editorial mt-1 text-[28px] leading-[30px] tabular-nums text-[var(--color-text)]">
                    {effectiveAqi}
                  </div>
                  <div className="mt-0.5 text-[12px] text-[var(--color-muted-text)]">
                    {liveWeather.cpcbCategory
                      ? translateAqiCategory(liveWeather.cpcbCategory, hi)
                      : hi
                      ? 'मैन्युअल / प्रीसेट'
                      : 'Manual/preset'}
                    {liveWeather.dominantPollutant
                      ? ` · ${hi ? 'मुख्य' : 'Main'}: ${liveWeather.dominantPollutant}`
                      : ''}
                  </div>
                </div>
              </div>
            )}

            {/* CPCB Station Pollutant Breakdown (api.dharun.dev) */}
            {cpcbPollutantRows.length > 0 && (
              <div className="mt-4 rounded-[16px] bg-[var(--color-control-bg)] p-4">
                <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 text-[12px]">
                  <span className="font-semibold text-[var(--color-text)]">
                    {hi ? 'निकटतम CPCB प्रदूषण स्टेशन:' : 'Nearest CPCB monitoring station:'}{' '}
                    {liveWeather?.cpcbStation || liveWeather?.city}
                  </span>
                  {liveWeather?.cpcbUpdated && (
                    <span className="text-[var(--color-muted-text)]">
                      {hi ? 'अपडेट:' : 'Station updated:'} {liveWeather.cpcbUpdated} IST
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap gap-2">
                  {cpcbPollutantRows.map((p) => (
                    <div
                      key={p.label}
                      className="rounded-[10px] bg-[var(--color-surface-solid)] px-3 py-1.5 text-[12px]"
                    >
                      <span className="text-[var(--color-muted-text)]">{p.label}: </span>
                      <span className="font-semibold tabular-nums text-[var(--color-text)]">
                        {p.val}
                      </span>
                      {p.max !== undefined && (
                        <span className="text-[11px] text-[var(--color-muted-text)]">
                          {' '}
                          (max {p.max})
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Elderly & Sick Patient Pollution Alerts */}
            {pollutantAlerts.length > 0 && (
              <div className="mt-4 grid gap-2 sm:grid-cols-2">
                {pollutantAlerts.map((pa) => (
                  <div
                    key={pa.id}
                    className={cn(
                      'rounded-[14px] p-3.5 text-[12.5px] leading-[18px]',
                      pa.severity === 'urgent'
                        ? 'bg-[var(--color-urgent-soft)] text-[var(--color-urgent)]'
                        : 'bg-[var(--color-control-bg)] text-[var(--color-text)]'
                    )}
                  >
                    <div className="font-semibold">
                      {pa.pollutant} ({pa.value}) — {hi ? pa.titleHi : pa.titleEn}
                    </div>
                    <p className="mt-1 opacity-90">{hi ? pa.adviceHi : pa.adviceEn}</p>
                  </div>
                ))}
              </div>
            )}

            {/* Dynamic alert banner */}
            <div
              className={cn(
                'mt-4 flex flex-wrap items-center justify-between gap-3 rounded-[14px] px-4 py-3 text-[13.5px]',
                weatherRisk.severity === 'critical'
                  ? 'bg-[var(--color-urgent-soft)] text-[var(--color-urgent)]'
                  : 'bg-[var(--color-control-bg)] text-[var(--color-text)]'
              )}
            >
              <span>{hi ? weatherRisk.headlineHi : weatherRisk.headlineEn}</span>
              <Button
                variant="secondary"
                size="sm"
                onClick={() =>
                  onSendWinterAdvisory(
                    liveWeather
                      ? `${liveWeather.city}: ${liveWeather.temperatureC}°C · AQI ${effectiveAqi}`
                      : hi
                      ? `विंटर सलाह (AQI ${effectiveAqi})`
                      : `Winter advisory (AQI ${effectiveAqi})`,
                    hi ? weatherRisk.headlineHi : weatherRisk.headlineEn,
                    weatherRisk.severity === 'critical'
                  )
                }
              >
                <Bell className="h-3.5 w-3.5" />
                {hi ? 'अलर्ट भेजें' : 'Send alert'}
              </Button>
            </div>
          </SurfaceCard>

          {/* Manual AQI slider + Hydration Tracker */}
          <div className="grid min-w-0 gap-6 lg:grid-cols-2">
            <SurfaceCard className="p-5 sm:p-6">
              <div className="flex items-center gap-2.5">
                <Wind className="h-5 w-5 text-[var(--color-text)]" />
                <div>
                  <h2 className="font-editorial text-[22px] leading-[28px] text-[var(--color-text)]">
                    {hi ? 'मैन्युअल AQI व स्मॉग सुरक्षा' : 'Manual AQI & smog guard'}
                  </h2>
                  <p className="text-[12px] text-[var(--color-muted-text)]">
                    {hi
                      ? `ऑफ़लाइन होने पर स्लाइड करें (वर्तमान: AQI ${effectiveAqi})`
                      : `Slide or tap presets if offline (current: AQI ${effectiveAqi})`}
                  </p>
                </div>
              </div>
              <div className="mt-4 grid gap-3">
                <input
                  type="range"
                  min={0}
                  max={500}
                  step={5}
                  value={manualAqi}
                  aria-label="Manual AQI value"
                  onChange={(e) => setManualAqi(Number(e.target.value))}
                  className="w-full cursor-pointer accent-[var(--color-accent)]"
                />
                <div className="flex flex-wrap gap-1.5">
                  {AQI_PRESETS.map((p) => (
                    <button
                      key={p.value}
                      type="button"
                      onClick={() => setManualAqi(p.value)}
                      className={cn(
                        'rounded-full px-3 py-1 text-[12px] font-medium cursor-pointer transition-colors',
                        manualAqi === p.value
                          ? 'bg-[var(--color-accent)] text-[var(--color-on-accent)]'
                          : 'bg-[var(--color-control-bg)] text-[var(--color-muted-text)] hover:text-[var(--color-text)]'
                      )}
                    >
                      {hi ? p.labelHi : p.label} ({p.value})
                    </button>
                  ))}
                </div>
                <p className="text-[12.5px] text-[var(--color-muted-text)]">
                  {hi ? (
                    <>
                      धूप व हल्की सैर का सर्वोत्तम समय: <strong>दोपहर 11:30 – 2:30 बजे</strong>
                    </>
                  ) : (
                    <>
                      Best midday sunlight & walk window: <strong>11:30 AM – 2:30 PM</strong>.
                    </>
                  )}
                </p>
              </div>
            </SurfaceCard>

            <SurfaceCard className="flex flex-col justify-between gap-4 p-5 sm:p-6">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <Droplets className="h-5 w-5 text-[var(--color-text)]" />
                  <div>
                    <h2 className="font-editorial text-[22px] leading-[28px] text-[var(--color-text)]">
                      {hi ? 'गर्म पानी ट्रैकर' : 'Warm hydration tracker'}
                    </h2>
                    <p className="text-[12px] text-[var(--color-muted-text)]">
                      {hi ? 'प्रतिदिन स्वतः रीसेट होता है' : 'Resets daily automatically'}
                    </p>
                  </div>
                </div>
                <Badge tone={hydration.count >= hydration.goal ? 'olive' : 'neutral'}>
                  {hydrationPct}%
                </Badge>
              </div>
              <div className="flex items-baseline justify-between gap-2">
                <div className="font-editorial text-[38px] leading-[40px] tabular-nums text-[var(--color-text)]">
                  {hydration.count}
                  <span className="ml-1.5 text-[16px] text-[var(--color-muted-text)]">
                    / {hydration.goal} {hi ? 'गिलास' : 'glasses'}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    aria-label={hi ? 'गिलास घटाएँ' : 'Decrease glasses'}
                    onClick={() =>
                      setHydration((prev) => ({ ...prev, count: Math.max(0, prev.count - 1) }))
                    }
                    className="g2-control inline-flex h-9 w-9 items-center justify-center bg-[var(--color-control-bg)] text-[var(--color-text)] hover:bg-[var(--color-control-hover)] cursor-pointer"
                  >
                    <Minus className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    aria-label={hi ? 'गर्म पानी का गिलास जोड़ें' : 'Add glass of warm water'}
                    onClick={() => setHydration((prev) => ({ ...prev, count: prev.count + 1 }))}
                    className="g2-control inline-flex h-9 w-9 items-center justify-center bg-[var(--color-accent)] text-[var(--color-on-accent)] hover:opacity-90 cursor-pointer"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--color-control-bg)]">
                <div
                  className="h-full rounded-full bg-[var(--color-accent)] transition-all duration-300"
                  style={{ width: `${hydrationPct}%` }}
                />
              </div>
            </SurfaceCard>
          </div>

          {/* Live Family Winter Watch */}
          <SurfaceCard className="p-5 sm:p-6">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-editorial text-[22px] leading-[28px] text-[var(--color-text)]">
                  {hi ? 'परिवार विंटर रिस्क वॉच' : 'Family winter watch'}
                </h2>
                <p className="text-[12px] text-[var(--color-muted-text)]">
                  {hi
                    ? 'असली सदस्यों, क्रिटिकल केयर, श्वसन रोग, पालतू जानवरों, BP व लैब रिपोर्ट से स्वतः तैयार'
                    : 'Auto-computed from real members, Critical Care flags, respiratory conditions, pets, BP & lab reports'}
                </p>
              </div>
              <Button variant="secondary" size="sm" onClick={() => onNavigate('senior')}>
                <ShieldCheck className="h-3.5 w-3.5" />
                {hi ? 'सीनियर मोड' : 'Senior Mode'}
              </Button>
            </div>
            {riskEntries.length === 0 ? (
              <p className="rounded-[14px] bg-[var(--color-control-bg)] px-4 py-4 text-center text-[13.5px] text-[var(--color-muted-text)]">
                {members.length === 0
                  ? hi
                    ? 'विंटर सुझाव देखने के लिए पहले परिवार के सदस्य जोड़ें।'
                    : 'Add family members first to see personalized winter care notes.'
                  : hi
                  ? 'वर्तमान रिकॉर्ड में कोई उच्च शीतकालीन जोखिम नहीं मिला।'
                  : 'No elevated winter flags detected from current records.'}
              </p>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                {riskEntries.map(({ member, notes, urgent }) => (
                  <div
                    key={member.id}
                    className={cn(
                      'flex items-start gap-3 rounded-[16px] p-4',
                      urgent ? 'bg-[var(--color-urgent-soft)]' : 'bg-[var(--color-control-bg)]'
                    )}
                  >
                    <MemberAvatar member={member} size="sm" />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[14px] font-medium text-[var(--color-text)]">
                          {hi ? member.nameHi : member.name}
                        </span>
                        {urgent && <Badge tone="urgent">{hi ? 'अलर्ट' : 'Alert'}</Badge>}
                      </div>
                      <ul className="mt-1 grid gap-1 text-[12.5px] text-[var(--color-muted-text)]">
                        {notes.map((n, i) => (
                          <li key={i}>• {n}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </SurfaceCard>

          {/* Checklist */}
          <SurfaceCard className="p-5 sm:p-6">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-editorial text-[22px] leading-[28px] text-[var(--color-text)]">
                  {hi ? 'सर्दी तैयारी चेकलिस्ट' : 'Winter readiness checklist'}
                </h2>
                <p className="text-[12px] text-[var(--color-muted-text)]">
                  {completedCount} / {tasks.length} {hi ? 'पूर्ण' : 'completed'} ({progressPct}%)
                </p>
              </div>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setTasks((prev) => prev.map((item) => ({ ...item, done: false })))}
              >
                {hi ? 'रीसेट करें' : 'Reset'}
              </Button>
            </div>
            <div className="mb-3 h-2 w-full overflow-hidden rounded-full bg-[var(--color-control-bg)]">
              <div
                className="h-full rounded-full bg-[var(--color-olive-muted)] transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <div className="grid gap-2">
              {tasks.map((task) => (
                <div
                  key={task.id}
                  className="flex items-center justify-between gap-3 rounded-[14px] bg-[var(--color-control-bg)] px-3.5 py-2.5"
                >
                  <button
                    type="button"
                    onClick={() =>
                      setTasks((prev) =>
                        prev.map((item) => (item.id === task.id ? { ...item, done: !item.done } : item))
                      )
                    }
                    className="flex min-w-0 flex-1 items-center gap-3 text-left cursor-pointer"
                  >
                    <span
                      className={cn(
                        'flex h-5 w-5 shrink-0 items-center justify-center rounded-[6px] border transition-colors',
                        task.done
                          ? 'border-[var(--color-accent)] bg-[var(--color-accent)] text-[var(--color-on-accent)]'
                          : 'border-[var(--color-border-strong)] bg-transparent'
                      )}
                    >
                      {task.done && <Check className="h-3.5 w-3.5" strokeWidth={2.5} />}
                    </span>
                    <span
                      className={cn(
                        'text-[13.5px]',
                        task.done ? 'line-through text-[var(--color-muted-text)]' : 'text-[var(--color-text)]'
                      )}
                    >
                      {hi ? task.labelHi : task.labelEn}
                    </span>
                  </button>
                  {task.custom && (
                    <button
                      type="button"
                      aria-label={hi ? 'हटाएँ' : 'Remove task'}
                      onClick={() => setTasks((prev) => prev.filter((item) => item.id !== task.id))}
                      className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[var(--color-muted-text)] hover:text-[var(--color-urgent)] cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>
            <form onSubmit={handleAddTask} className="mt-3 flex flex-wrap gap-2">
              <Input
                value={newTaskText}
                onChange={(e) => setNewTaskText(e.target.value)}
                placeholder={hi ? 'अपना विंटर कार्य जोड़ें…' : 'Add a custom winter reminder…'}
                className="min-w-[200px] flex-1"
              />
              <Button variant="primary" type="submit">
                <Plus className="h-4 w-4" />
                {hi ? 'जोड़ें' : 'Add'}
              </Button>
            </form>
          </SurfaceCard>
        </div>
      )}

      {/* ================= TAB 2: ASHWINI CARE METHOD (AYURVEDA) ================= */}
      {tab === 'ashwini' && (
        <div className="grid min-w-0 gap-6">
          <SurfaceCard className="p-5 sm:p-6">
            <h2 className="font-editorial text-[26px] leading-[32px] text-[var(--color-text)]">
              {hi ? 'अश्विनी केयर पद्धति (हेमंत व शिशिर ऋतुचर्या)' : 'Ashwini Care Method (AYUSH Winter Ritucharya)'}
            </h2>
            <p className="mt-1.5 max-w-[70ch] text-[13.5px] text-[var(--color-muted-text)]">
              {hi
                ? 'आयुष मंत्रालय के हेमंत व शिशिर ऋतुचर्या सिद्धांतों पर आधारित पारंपरिक भारतीय शीतकालीन देखभाल। यह सामान्य स्वास्थ्य मार्गदर्शन है — डॉक्टर द्वारा दी गई दवा न बंद करें।'
                : 'Grounded in Ministry of AYUSH Hemanta & Shishira Ritucharya principles (mid-Nov to mid-Mar). Traditional wellness guidance — never replaces prescribed medication.'}
            </p>
          </SurfaceCard>

          {(['aahara', 'vihara', 'rasayana'] as const).map((cat) => {
            const label =
              cat === 'aahara'
                ? hi
                  ? 'आहार (भोजन व पेय)'
                  : 'Aahara — Winter Diet'
                : cat === 'vihara'
                ? hi
                  ? 'विहार (दैनिक दिनचर्या)'
                  : 'Vihara — Daily Routine'
                : hi
                ? 'रसायन (रोग प्रतिरोधक क्षमता)'
                : 'Rasayana — Immunity & Transition'
            const items = ASHWINI_CARE_PILLARS.filter((p) => p.category === cat)
            return (
              <div key={cat} className="grid gap-3">
                <h3 className="font-editorial text-[22px] leading-[28px] text-[var(--color-text)]">
                  {label}
                </h3>
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                  {items.map((item) => (
                    <SurfaceCard key={item.id} className="flex flex-col justify-between gap-3 p-5">
                      <div>
                        <h4 className="text-[15px] font-medium text-[var(--color-text)]">
                          {hi ? item.titleHi : item.titleEn}
                        </h4>
                        <p className="mt-2 text-[13.5px] leading-[20px] text-[var(--color-muted-text)]">
                          {hi ? item.detailHi : item.detailEn}
                        </p>
                      </div>
                      {(item.cautionEn || item.cautionHi) && (
                        <p className="rounded-[10px] bg-[var(--color-control-bg)] px-3 py-2 text-[12px] text-[var(--color-text)]">
                          <strong>{hi ? 'ध्यान दें:' : 'Note:'}</strong>{' '}
                          {hi ? item.cautionHi : item.cautionEn}
                        </p>
                      )}
                    </SurfaceCard>
                  ))}
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* ================= TAB 3: YOGA & PRANAYAMA ================= */}
      {tab === 'yoga' && (
        <div className="grid min-w-0 gap-6">
          <SurfaceCard className="flex flex-wrap items-center justify-between gap-4 p-5 sm:p-6">
            <div>
              <h2 className="font-editorial text-[24px] leading-[30px] text-[var(--color-text)]">
                {hi ? 'निर्देशित श्वास अभ्यास (4-6 लय)' : 'Guided calm breathing pacer (4s / 6s)'}
              </h2>
              <p className="mt-1 text-[13px] text-[var(--color-muted-text)]">
                {hi
                  ? 'गर्म कमरे में अभ्यास करें। अस्थमा होने पर इन्हेलर पास रखें और उच्च BP में साँस न रोकें।'
                  : 'Practice indoors in a warm room. Keep rescue inhaler nearby if asthmatic; skip breath holds in high BP.'}
              </p>
            </div>
            <div className="flex items-center gap-4">
              <div className="text-right">
                <div className="text-[12px] uppercase tracking-[0.06em] text-[var(--color-muted-text)]">
                  {breathingActive
                    ? isInhale
                      ? hi
                        ? 'धीरे साँस लें'
                        : 'Inhale gently'
                      : hi
                      ? 'धीरे छोड़ें'
                      : 'Exhale slowly'
                    : hi
                    ? 'तैयार'
                    : 'Ready'}
                </div>
                <div className="font-editorial text-[34px] leading-[36px] tabular-nums text-[var(--color-text)]">
                  {breathingActive ? `${breathCountdown}s` : '4–6s'}
                </div>
              </div>
              <Button
                variant={breathingActive ? 'secondary' : 'primary'}
                onClick={() => {
                  setBreathTick(0)
                  setBreathingActive((prev) => !prev)
                }}
              >
                {breathingActive ? <Square className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                {breathingActive ? (hi ? 'रोकें' : 'Stop') : hi ? 'शुरू करें' : 'Start'}
              </Button>
            </div>
          </SurfaceCard>

          <div className="grid gap-4 md:grid-cols-2">
            {WINTER_YOGA_LIBRARY.map((pose) => (
              <SurfaceCard key={pose.id} className="flex flex-col justify-between gap-3 p-5">
                <div>
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <h3 className="font-editorial text-[21px] leading-[26px] text-[var(--color-text)]">
                        {hi ? pose.nameHi : pose.nameEn}
                      </h3>
                      <p className="mt-0.5 text-[12px] text-[var(--color-muted-text)]">
                        {pose.type === 'pranayama'
                          ? hi
                            ? 'प्राणायाम'
                            : 'Pranayama'
                          : hi
                          ? 'सरल आसन'
                          : 'Gentle Asana'}{' '}
                        · {pose.duration}
                      </p>
                    </div>
                    <Badge tone={pose.safeForSeniors ? 'olive' : 'neutral'}>
                      {pose.safeForSeniors
                        ? hi
                          ? 'बुज़ुर्ग सुरक्षित'
                          : 'Senior friendly'
                        : hi
                        ? 'सावधानी'
                        : 'Caution'}
                    </Badge>
                  </div>
                  <p className="mt-2.5 text-[13.5px] text-[var(--color-text)]">
                    {hi ? pose.benefitsHi : pose.benefitsEn}
                  </p>
                  <ol className="mt-3 list-decimal space-y-1 pl-5 text-[12.5px] text-[var(--color-muted-text)]">
                    {(hi ? pose.stepsHi : pose.stepsEn).map((s, idx) => (
                      <li key={idx}>{s}</li>
                    ))}
                  </ol>
                </div>
                <p className="rounded-[10px] bg-[var(--color-control-bg)] px-3 py-2 text-[12px] text-[var(--color-text)]">
                  <strong>{hi ? 'सावधानी:' : 'Precaution:'}</strong>{' '}
                  {hi ? pose.cautionHi : pose.cautionEn}
                </p>
              </SurfaceCard>
            ))}
          </div>
        </div>
      )}

      {/* ================= TAB 4: DIRECT BUY ONLINE ================= */}
      {tab === 'buy' && (
        <div className="grid min-w-0 gap-6">
          <SurfaceCard className="p-5 sm:p-6">
            <h2 className="font-editorial text-[24px] leading-[30px] text-[var(--color-text)]">
              {hi
                ? 'घर बैठे दवाइयाँ व विंटर आवश्यक सामान खरीदें'
                : 'Direct online ordering (stay warm indoors)'}
            </h2>
            <p className="mt-1 text-[13px] text-[var(--color-muted-text)]">
              {hi
                ? 'चयनित दवा या सामान सीधे Amazon India, Tata 1mg, Apollo Pharmacy या PharmEasy पर खोलें। ऑर्डर से पहले डॉक्टर का पर्चा और खुराक अवश्य जाँचें।'
                : 'Opens the exact medicine or winter essential directly on Amazon India, Tata 1mg, Apollo Pharmacy, or PharmEasy. Always verify prescription & dosage before ordering.'}
            </p>

            <div className="mt-4 flex flex-wrap gap-2">
              <Input
                value={buyQuery}
                onChange={(e) => setBuyQuery(e.target.value)}
                placeholder={
                  hi
                    ? 'दवा या सामान लिखें (जैसे: Dolo 650, N95 मास्क, पल्स ऑक्सीमीटर)'
                    : 'Type any medicine or item (e.g. Dolo 650, N95 mask, Pulse oximeter)'
                }
                className="min-w-[220px] flex-1"
              />
            </div>

            {customBuyLinks && (
              <div className="mt-3 flex flex-wrap gap-2">
                <a
                  href={customBuyLinks.amazon}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="g2-control inline-flex h-9 items-center gap-1.5 bg-[var(--color-accent)] px-3.5 text-[13px] font-medium text-[var(--color-on-accent)] no-underline hover:opacity-90"
                >
                  Amazon.in <ExternalLink className="h-3.5 w-3.5" />
                </a>
                <a
                  href={customBuyLinks.oneMg}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="g2-control inline-flex h-9 items-center gap-1.5 bg-[var(--color-control-bg)] px-3.5 text-[13px] font-medium text-[var(--color-text)] no-underline hover:bg-[var(--color-control-hover)]"
                >
                  Tata 1mg <ExternalLink className="h-3.5 w-3.5" />
                </a>
                <a
                  href={customBuyLinks.apollo}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="g2-control inline-flex h-9 items-center gap-1.5 bg-[var(--color-control-bg)] px-3.5 text-[13px] font-medium text-[var(--color-text)] no-underline hover:bg-[var(--color-control-hover)]"
                >
                  Apollo Pharmacy <ExternalLink className="h-3.5 w-3.5" />
                </a>
                <a
                  href={customBuyLinks.pharmeasy}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="g2-control inline-flex h-9 items-center gap-1.5 bg-[var(--color-control-bg)] px-3.5 text-[13px] font-medium text-[var(--color-text)] no-underline hover:bg-[var(--color-control-hover)]"
                >
                  PharmEasy <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
            )}
          </SurfaceCard>

          <SurfaceCard className="p-5 sm:p-6">
            <h3 className="font-editorial mb-3 text-[22px] leading-[28px] text-[var(--color-text)]">
              {hi
                ? `आपके परिवार की दवाइयाँ (${activeMedsForBuy.length})`
                : `Your household medicines (${activeMedsForBuy.length})`}
            </h3>
            {activeMedsForBuy.length === 0 ? (
              <p className="text-[13.5px] text-[var(--color-muted-text)]">
                {hi
                  ? '1-क्लिक ऑर्डर लिंक देखने के लिए दवाइयाँ टैब में दवा जोड़ें।'
                  : 'Add medicines in the Medicines tab to see 1-click reorder links here.'}
              </p>
            ) : (
              <div className="grid gap-2.5 sm:grid-cols-2">
                {activeMedsForBuy.map((med) => {
                  const links = buildMedicineBuyLinks(`${med.name} ${med.dosage}`.trim())
                  const owner = members.find((m) => m.id === med.memberId)
                  return (
                    <div
                      key={med.id}
                      className="flex flex-col justify-between gap-2.5 rounded-[14px] bg-[var(--color-control-bg)] p-4"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[14px] font-medium text-[var(--color-text)]">
                            {med.name}
                          </span>
                          <Badge tone={med.daysLeft <= 7 ? 'urgent' : 'neutral'}>
                            {med.daysLeft} {hi ? 'दिन बाकी' : 'd left'}
                          </Badge>
                        </div>
                        <p className="mt-0.5 text-[12px] text-[var(--color-muted-text)]">
                          {owner ? `${hi ? owner.nameHi : owner.name} · ` : ''}
                          {med.dosage}
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        <a
                          href={links.amazon}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="rounded-full bg-[var(--color-accent)] px-3 py-1 text-[11.5px] font-medium text-[var(--color-on-accent)] no-underline hover:opacity-90"
                        >
                          Amazon.in ↗
                        </a>
                        <a
                          href={links.oneMg}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="rounded-full bg-[var(--color-background)] px-3 py-1 text-[11.5px] font-medium text-[var(--color-text)] no-underline hover:opacity-80"
                        >
                          1mg ↗
                        </a>
                        <a
                          href={links.apollo}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="rounded-full bg-[var(--color-background)] px-3 py-1 text-[11.5px] font-medium text-[var(--color-text)] no-underline hover:opacity-80"
                        >
                          Apollo ↗
                        </a>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </SurfaceCard>

          <SurfaceCard className="p-5 sm:p-6">
            <h3 className="font-editorial mb-3 text-[22px] leading-[28px] text-[var(--color-text)]">
              {hi ? 'सर्दी के आवश्यक घरेलू सामान' : 'Winter home-care essentials'}
            </h3>
            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
              {WINTER_ESSENTIALS.map((item) => {
                const links = buildMedicineBuyLinks(item.name)
                return (
                  <div
                    key={item.name}
                    className="flex flex-col justify-between gap-2.5 rounded-[14px] bg-[var(--color-control-bg)] p-3.5"
                  >
                    <div>
                      <Badge tone="neutral">{hi ? item.tagHi : item.tag}</Badge>
                      <div className="mt-2 text-[13.5px] font-medium text-[var(--color-text)]">
                        {hi ? item.nameHi : item.name}
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      <a
                        href={links.amazon}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="rounded-full bg-[var(--color-accent)] px-2.5 py-1 text-[11px] font-medium text-[var(--color-on-accent)] no-underline hover:opacity-90"
                      >
                        Amazon ↗
                      </a>
                      <a
                        href={links.pharmeasy}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="rounded-full bg-[var(--color-background)] px-2.5 py-1 text-[11px] font-medium text-[var(--color-text)] no-underline hover:opacity-80"
                      >
                        PharmEasy ↗
                      </a>
                    </div>
                  </div>
                )
              })}
            </div>
          </SurfaceCard>
        </div>
      )}
    </div>
  )
}
