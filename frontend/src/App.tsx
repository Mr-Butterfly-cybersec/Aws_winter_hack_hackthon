import { useEffect, useState } from 'react'
import {
  AlertTriangle,
  BarChart3,
  Bell,
  CalendarHeart,
  FileText,
  HeartPulse,
  LayoutDashboard,
  Loader2,
  LocateFixed,
  LogOut,
  Mail,
  MapPin,
  MessageSquare,
  Pill,
  Plus,
  ShieldCheck,
  SlidersHorizontal,
  Snowflake,
  Stethoscope,
  UserRound,
  Users,
  Volume2,
  X,
} from 'lucide-react'
import { BrandLogoIcon, BrandMark } from './components/ui/BrandMark'
import { FloatingBubbles } from './components/ui/FloatingBubbles'
import { SnowOverlay } from './components/ui/SnowOverlay'
import { GlowFrame, WINTER_BLUE_COLORS } from './components/ui/glow'
import { ashApi, configureAuthTokenProvider, setActiveHouseholdId, toE164Phone } from './services/api'
import { getIdToken, restoreSession, signIn, signOut } from './services/auth'
import { Button, Field, Input, Modal } from './components/ui/primitives'
import { MemberAvatar } from './components/ui/MemberAvatar'
import { LoginView } from './components/LoginView'
import { OnboardingView } from './components/OnboardingView'
import { AccessibilityModal } from './components/AccessibilityModal'
import { EmergencyModal } from './components/EmergencyModal'
import { AddMemberModal } from './components/AddMemberModal'
import { MemberPhotoModal } from './components/MemberPhotoModal'
import { OverviewView } from './components/views/OverviewView'
import { FamilyView } from './components/views/FamilyView'
import { MedicinesView } from './components/views/MedicinesView'
import { RecordsView } from './components/views/RecordsView'
import { DoctorsView } from './components/views/DoctorsView'
import { ConditionsView } from './components/views/ConditionsView'
import { AnalyticsView } from './components/views/AnalyticsView'
import { AlertsView } from './components/views/AlertsView'
import { WomensHealthView } from './components/views/WomensHealthView'
import { SeniorModeView } from './components/views/SeniorModeView'
import { CriticalCareView } from './components/views/CriticalCareView'
import { WinterSpecialView } from './components/views/WinterSpecialView'
import {
  fetchLiveWeatherAndAqi,
  geocodeCity,
  loadSavedWeatherLocation,
  saveWeatherLocation,
  type LiveWeatherSnapshot,
  type SavedWeatherLocation,
} from './services/weather'
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarHeader,
  SidebarInset,
  SidebarMenuButton,
  SidebarProvider,
  SidebarTrigger,
  useSidebar,
} from './components/ui/sidebar'
import {
  SEED_ALERT_LOGS,
  SEED_ALERT_RULES,
  SEED_ALLERGIES,
  SEED_CONDITIONS,
  SEED_CYCLES,
  SEED_DOCTORS,
  SEED_MEDICINES,
  SEED_MEMBERS,
  SEED_RECORDS,
  SEED_VITALS,
} from './data/seedData'
import { TRANSLATIONS } from './i18n/translations'
import { usePreferences } from './hooks/usePreferences'
import { cn, uid } from './lib/utils'
import type {
  AlertLogEntry,
  AlertRule,
  AlexaDevice,
  Allergy,
  AppSection,
  Condition,
  CycleLog,
  Doctor,
  FamilyMember,
  MedicalRecord,
  Medicine,
  VitalPoint,
} from './types/health'

const AUTH_KEY = 'ash_demo_auth_v1'
const MEMBERS_KEY = 'ash_members_v3'
const HOUSEHOLD_KEY = 'ash_household_name_v1'
const DATA_KEY = 'ash_workspace_data_v1'
const ALEXA_DEVICES_KEY = 'ash_alexa_devices_v1'
const SNOW_KEY = 'ash_snow_enabled_v1'

interface DashboardAlertBanner {
  id: string
  channel: 'Alexa' | 'SMS' | 'Email' | 'SOS'
  title: string
  memberName: string
  message: string
  isDemo: boolean
  urgent?: boolean
}

const AWS_ENABLED = ashApi.isEnabled()

function loadStored<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return fallback
    const parsed = JSON.parse(raw)
    return parsed ?? fallback
  } catch {
    return fallback
  }
}

interface QuickNote {
  id: string
  text: string
  createdAt: string
  memberName: string
  viaVoice: boolean
}

function SidebarBrand({
  language,
  onClick,
}: {
  language: 'en' | 'hi'
  onClick: () => void
}) {
  const { collapsed } = useSidebar()
  return (
    <button
      type="button"
      onClick={onClick}
      title="Ashwini Kumar Shivir"
      className={cn(
        'flex w-full items-center cursor-pointer overflow-hidden',
        collapsed && 'lg:justify-center'
      )}
    >
      <BrandMark
        language={language}
        compact
        hideText={false}
        className={collapsed ? 'lg:[&>span:last-child]:hidden' : undefined}
      />
    </button>
  )
}

export default function App() {
  const prefs = usePreferences()
  const t = TRANSLATIONS[prefs.language]

  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() => {
    try {
      if (AWS_ENABLED) return Boolean(restoreSession())
      return localStorage.getItem(AUTH_KEY) === 'true'
    } catch {
      return false
    }
  })

  const [userEmail, setUserEmail] = useState<string>(() => {
    if (!AWS_ENABLED) return ''
    return restoreSession()?.email || ''
  })

  const [hydrating, setHydrating] = useState<boolean>(() => AWS_ENABLED && Boolean(restoreSession()))
  const [hydrated, setHydrated] = useState<boolean>(() => !AWS_ENABLED)
  const [sessionEpoch, setSessionEpoch] = useState<number>(0)

  const [section, setSection] = useState<AppSection>('overview')
  const [selectedMemberId, setSelectedMemberId] = useState<string>('all')

  // In AWS mode, start completely EMPTY so no demo data ever leaks to real users.
  const [members, setMembers] = useState<FamilyMember[]>(() =>
    AWS_ENABLED ? [] : loadStored(MEMBERS_KEY, SEED_MEMBERS)
  )
  const [medicines, setMedicines] = useState<Medicine[]>(() =>
    AWS_ENABLED ? [] : loadStored(`${DATA_KEY}_medicines`, SEED_MEDICINES)
  )
  const [records, setRecords] = useState<MedicalRecord[]>(() =>
    AWS_ENABLED ? [] : loadStored(`${DATA_KEY}_records`, SEED_RECORDS)
  )
  const [doctors, setDoctors] = useState<Doctor[]>(() =>
    AWS_ENABLED ? [] : loadStored(`${DATA_KEY}_doctors`, SEED_DOCTORS)
  )
  const [allergies, setAllergies] = useState<Allergy[]>(() =>
    AWS_ENABLED ? [] : loadStored(`${DATA_KEY}_allergies`, SEED_ALLERGIES)
  )
  const [conditions, setConditions] = useState<Condition[]>(() =>
    AWS_ENABLED ? [] : loadStored(`${DATA_KEY}_conditions`, SEED_CONDITIONS)
  )
  const [cycles, setCycles] = useState<CycleLog[]>(() =>
    AWS_ENABLED ? [] : loadStored(`${DATA_KEY}_cycles`, SEED_CYCLES)
  )
  const [alertRules, setAlertRules] = useState<AlertRule[]>(() =>
    AWS_ENABLED ? [] : loadStored(`${DATA_KEY}_alerts`, SEED_ALERT_RULES)
  )
  const [alertLogs, setAlertLogs] = useState<AlertLogEntry[]>(() =>
    AWS_ENABLED ? [] : loadStored(`${DATA_KEY}_alertLogs`, SEED_ALERT_LOGS)
  )
  const [quickNotes, setQuickNotes] = useState<QuickNote[]>(() =>
    AWS_ENABLED
      ? []
      : loadStored(`${DATA_KEY}_notes`, [
          {
            id: 'qn-1',
            text: 'Dad morning BP reading: 127/78 mmHg before breakfast.',
            createdAt: 'Today, 08:12 AM',
            memberName: 'Rajesh Sharma',
            viaVoice: true,
          },
        ])
  )
  const [vitalsMap, setVitalsMap] = useState<Record<string, VitalPoint[]>>(() =>
    AWS_ENABLED ? {} : SEED_VITALS
  )

  const [householdName, setHouseholdName] = useState<string>(() =>
    AWS_ENABLED ? '' : localStorage.getItem(HOUSEHOLD_KEY) || 'Sharma Family'
  )
  const [openHouseholdEdit, setOpenHouseholdEdit] = useState(false)
  const [householdDraft, setHouseholdDraft] = useState(householdName)

  const [openSettings, setOpenSettings] = useState(false)
  const [openAddMember, setOpenAddMember] = useState(false)
  const [photoEditMember, setPhotoEditMember] = useState<FamilyMember | null>(null)
  const [emergencyMemberId, setEmergencyMemberId] = useState<string | null>(null)
  const [toast, setToast] = useState<string | null>(null)
  const [alexaDevices, setAlexaDevices] = useState<AlexaDevice[]>(() =>
    loadStored<AlexaDevice[]>(ALEXA_DEVICES_KEY, [])
  )
  const [dashboardAlerts, setDashboardAlerts] = useState<DashboardAlertBanner[]>([])
  const [weatherLocation, setWeatherLocation] = useState<SavedWeatherLocation | null>(() =>
    loadSavedWeatherLocation()
  )
  const [liveWeather, setLiveWeather] = useState<LiveWeatherSnapshot | null>(null)
  const [openLocationModal, setOpenLocationModal] = useState(false)
  const [locCityDraft, setLocCityDraft] = useState(() => loadSavedWeatherLocation()?.city || '')
  const [locModalLoading, setLocModalLoading] = useState(false)
  const [locModalError, setLocModalError] = useState('')
  const [snowEnabled, setSnowEnabled] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(SNOW_KEY)
      return saved === null ? true : saved === 'true'
    } catch {
      return true
    }
  })

  useEffect(() => {
    try {
      localStorage.setItem(SNOW_KEY, String(snowEnabled))
    } catch {
      // ignore storage errors
    }
  }, [snowEnabled])

  // Auto-fetch Open-Meteo weather & AQI whenever a saved location exists
  useEffect(() => {
    if (!weatherLocation) return
    let cancelled = false
    fetchLiveWeatherAndAqi(weatherLocation)
      .then((snap) => {
        if (!cancelled) setLiveWeather(snap)
      })
      .catch(() => {
        // Keep UI calm if offline
      })
    return () => {
      cancelled = true
    }
  }, [weatherLocation?.latitude, weatherLocation?.longitude, weatherLocation?.city])

  const applyNewWeatherLocation = async (loc: SavedWeatherLocation) => {
    saveWeatherLocation(loc)
    setWeatherLocation(loc)
    setLocCityDraft(loc.city)
    const snap = await fetchLiveWeatherAndAqi(loc)
    setLiveWeather(snap)
    return snap
  }

  const handleSaveLocationCity = async (e: React.FormEvent) => {
    e.preventDefault()
    setLocModalError('')
    const trimmed = locCityDraft.trim()
    if (!trimmed) {
      setLocModalError('Enter a city name or click Use GPS.')
      return
    }
    setLocModalLoading(true)
    try {
      const geo = await geocodeCity(trimmed)
      const snap = await applyNewWeatherLocation({
        city: geo.name,
        country: geo.country,
        latitude: geo.latitude,
        longitude: geo.longitude,
      })
      setOpenLocationModal(false)
      notify(`Weather updated: ${snap.city} (${snap.temperatureC}°C).`)
    } catch (err) {
      setLocModalError(err instanceof Error ? err.message : 'Could not update location.')
    } finally {
      setLocModalLoading(false)
    }
  }

  const handleUseGpsInModal = () => {
    setLocModalError('')
    if (!navigator.geolocation) {
      setLocModalError('Geolocation is not supported in this browser.')
      return
    }
    setLocModalLoading(true)
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const snap = await applyNewWeatherLocation({
            city: 'Your location',
            latitude: pos.coords.latitude,
            longitude: pos.coords.longitude,
          })
          setOpenLocationModal(false)
          notify(`Location set via GPS (${snap.temperatureC}°C).`)
        } catch (err) {
          setLocModalError(err instanceof Error ? err.message : 'Failed to fetch GPS weather.')
        } finally {
          setLocModalLoading(false)
        }
      },
      () => {
        setLocModalLoading(false)
        setLocModalError('Location permission denied. Enter a city name instead.')
      },
      { timeout: 8000 }
    )
  }

  useEffect(() => {
    try {
      localStorage.setItem(ALEXA_DEVICES_KEY, JSON.stringify(alexaDevices))
    } catch {
      // ignore storage quota errors
    }
  }, [alexaDevices])

  const pushDashboardAlert = (alert: Omit<DashboardAlertBanner, 'id'>) => {
    const id = uid('ban')
    setDashboardAlerts((prev) => [{ ...alert, id }, ...prev].slice(0, 3))
    window.setTimeout(() => {
      setDashboardAlerts((prev) => prev.filter((item) => item.id !== id))
    }, 4800)
  }

  const notify = (msg: string) => {
    setToast(msg)
    window.setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr))
    }, 3200)
  }

  const clearWorkspaceState = () => {
    setMembers([])
    setMedicines([])
    setRecords([])
    setDoctors([])
    setAllergies([])
    setConditions([])
    setCycles([])
    setAlertRules([])
    setAlertLogs([])
    setQuickNotes([])
    setVitalsMap({})
    setHouseholdName('')
    setSelectedMemberId('all')
    setSection('overview')
    setEmergencyMemberId(null)
    setPhotoEditMember(null)
    setDashboardAlerts([])
    setHydrated(false)
  }

  // Restore Cognito session on boot
  useEffect(() => {
    if (!AWS_ENABLED) return
    const session = restoreSession()
    if (!session) {
      setIsAuthenticated(false)
      setHydrating(false)
      return
    }
    configureAuthTokenProvider(getIdToken)
    setActiveHouseholdId(session.householdId)
    setUserEmail(session.email)
  }, [])

  // Persist demo state ONLY when AWS backend is disabled
  useEffect(() => {
    if (AWS_ENABLED) return
    try {
      localStorage.setItem(AUTH_KEY, isAuthenticated ? 'true' : 'false')
      localStorage.setItem(HOUSEHOLD_KEY, householdName)
      localStorage.setItem(MEMBERS_KEY, JSON.stringify(members))
      localStorage.setItem(`${DATA_KEY}_medicines`, JSON.stringify(medicines))
      localStorage.setItem(`${DATA_KEY}_records`, JSON.stringify(records))
      localStorage.setItem(`${DATA_KEY}_doctors`, JSON.stringify(doctors))
      localStorage.setItem(`${DATA_KEY}_allergies`, JSON.stringify(allergies))
      localStorage.setItem(`${DATA_KEY}_conditions`, JSON.stringify(conditions))
      localStorage.setItem(`${DATA_KEY}_cycles`, JSON.stringify(cycles))
      localStorage.setItem(`${DATA_KEY}_alerts`, JSON.stringify(alertRules))
      localStorage.setItem(`${DATA_KEY}_alertLogs`, JSON.stringify(alertLogs))
      localStorage.setItem(`${DATA_KEY}_notes`, JSON.stringify(quickNotes))
    } catch {
      // ignore storage errors
    }
  }, [
    isAuthenticated,
    householdName,
    members,
    medicines,
    records,
    doctors,
    allergies,
    conditions,
    cycles,
    alertRules,
    alertLogs,
    quickNotes,
  ])

  // Hydrate strictly from the signed-in user's DynamoDB partition
  useEffect(() => {
    if (!isAuthenticated || !AWS_ENABLED) return
    let cancelled = false
    setHydrating(true)
    setHydrated(false)

    Promise.allSettled([
      ashApi.getHousehold(),
      ashApi.list<FamilyMember>('members'),
      ashApi.list<Medicine>('medicines'),
      ashApi.list<MedicalRecord>('records'),
      ashApi.list<Doctor>('doctors'),
      ashApi.list<Allergy>('allergies'),
      ashApi.list<Condition>('conditions'),
      ashApi.list<CycleLog>('cycles'),
      ashApi.list<AlertRule>('alerts'),
      ashApi.getAlertLogs(),
      ashApi.list<{
        id: string
        text: string
        createdAt?: string
        memberId?: string
        viaVoice?: boolean
      }>('notes'),
      ashApi.list<VitalPoint & { memberId?: string }>('vitals'),
    ]).then(([hh, mem, med, rec, doc, alg, con, cyc, alr, logs, notesRes, vitalsRes]) => {
      if (cancelled) return

      const loadedMembers = mem.status === 'fulfilled' ? mem.value.items : []
      setMembers(loadedMembers)
      setMedicines(med.status === 'fulfilled' ? med.value.items : [])
      setRecords(rec.status === 'fulfilled' ? rec.value.items : [])
      setDoctors(doc.status === 'fulfilled' ? doc.value.items : [])
      setAllergies(alg.status === 'fulfilled' ? alg.value.items : [])
      setConditions(con.status === 'fulfilled' ? con.value.items : [])
      setCycles(cyc.status === 'fulfilled' ? cyc.value.items : [])
      setAlertRules(alr.status === 'fulfilled' ? alr.value.items : [])

      if (hh.status === 'fulfilled' && hh.value.household?.name) {
        // Ignore the backend's hard-coded default placeholder if the user has 0 members yet
        const backendName = hh.value.household.name
        setHouseholdName(
          loadedMembers.length === 0 && backendName === 'Sharma Family' ? '' : backendName
        )
      } else {
        setHouseholdName('')
      }

      if (logs.status === 'fulfilled') {
        setAlertLogs(
          logs.value.items.map((l) => ({
            id: l.id,
            timestamp: l.timestamp
              ? new Date(l.timestamp).toLocaleString('en-IN', {
                  day: 'numeric',
                  month: 'short',
                  hour: '2-digit',
                  minute: '2-digit',
                })
              : 'Recent',
            memberName: l.memberName || 'Household',
            channel: l.channel || 'SMS',
            message: l.message || '',
            status: l.status === 'Sent' || l.status === 'Acknowledged' ? l.status : 'Simulated',
          }))
        )
      } else {
        setAlertLogs([])
      }

      if (notesRes.status === 'fulfilled') {
        setQuickNotes(
          notesRes.value.items
            .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''))
            .map((n) => {
              const owner = loadedMembers.find((m) => m.id === n.memberId)
              return {
                id: n.id,
                text: n.text,
                createdAt: n.createdAt
                  ? new Date(n.createdAt).toLocaleString('en-IN', {
                      day: 'numeric',
                      month: 'short',
                      hour: '2-digit',
                      minute: '2-digit',
                    })
                  : 'Just now',
                memberName: owner ? owner.name : 'Household',
                viaVoice: Boolean(n.viaVoice),
              }
            })
        )
      } else {
        setQuickNotes([])
      }

      if (vitalsRes.status === 'fulfilled') {
        const grouped: Record<string, VitalPoint[]> = {}
        for (const v of vitalsRes.value.items) {
          const mid = v.memberId || loadedMembers[0]?.id
          if (!mid) continue
          if (!grouped[mid]) grouped[mid] = []
          grouped[mid].push(v)
        }
        setVitalsMap(grouped)
      } else {
        setVitalsMap({})
      }
      setHydrated(true)
      setHydrating(false)

      const anyRejected = [hh, mem, med, rec, doc, alg, con, cyc, alr].some(
        (r) => r.status === 'rejected'
      )
      if (anyRejected) {
        notify('Some AWS records could not load. Check CORS or your session.')
      }
    })

    return () => {
      cancelled = true
    }
  }, [isAuthenticated, sessionEpoch])

  const handleSignOut = () => {
    signOut()
    if (AWS_ENABLED) {
      clearWorkspaceState()
      setUserEmail('')
    }
    setIsAuthenticated(false)
  }

  const syncError = (label: string, err: unknown) => {
    console.error(label, err)
    notify(err instanceof Error ? `${label}: ${err.message}` : `${label} failed.`)
  }

  const coreNav: Array<{ id: AppSection; label: string; icon: typeof LayoutDashboard }> = [
    { id: 'overview', label: t.navOverview, icon: LayoutDashboard },
    { id: 'medicines', label: t.navMedicines, icon: Pill },
    { id: 'records', label: t.navRecords, icon: FileText },
    { id: 'doctors', label: t.navDoctors, icon: UserRound },
    { id: 'conditions', label: t.navConditions, icon: Stethoscope },
    { id: 'analytics', label: t.navAnalytics, icon: BarChart3 },
    { id: 'alerts', label: t.navAlerts, icon: Bell },
  ]

  const careModesNav: Array<{ id: AppSection; label: string; icon: typeof LayoutDashboard }> = [
    { id: 'womens', label: t.navWomens, icon: CalendarHeart },
    { id: 'senior', label: t.navSenior, icon: ShieldCheck },
    {
      id: 'critical',
      label: prefs.language === 'hi' ? 'क्रिटिकल केयर' : 'Critical Care',
      icon: HeartPulse,
    },
    {
      id: 'winter',
      label: prefs.language === 'hi' ? 'विंटर स्पेशल' : 'Winter Special',
      icon: Snowflake,
    },
  ]

  const activeSectionLabel =
    section === 'family'
      ? householdName || t.allFamily
      : [...coreNav, ...careModesNav].find((n) => n.id === section)?.label || t.navOverview

  if (!isAuthenticated) {
    return (
      <>
        <LoginView
          t={t}
          language={prefs.language}
          theme={prefs.theme}
          font={prefs.font}
          textSize={prefs.textSize}
          awsMode={AWS_ENABLED}
          onOpenSettings={() => setOpenSettings(true)}
          onLanguageChange={prefs.setLanguage}
          onLogin={async (email, password) => {
            if (AWS_ENABLED) {
              if (!email || !password) {
                throw new Error(
                  prefs.language === 'hi'
                    ? 'कृपया ईमेल और पासवर्ड दर्ज करें।'
                    : 'Enter your email and password.'
                )
              }
              const session = await signIn(email, password)
              clearWorkspaceState()
              configureAuthTokenProvider(getIdToken)
              setActiveHouseholdId(session.householdId)
              setUserEmail(session.email)
              setSessionEpoch((n) => n + 1)
              setIsAuthenticated(true)
              notify(
                prefs.language === 'hi' ? 'साइन इन सफल।' : 'Signed in successfully.'
              )
              return
            }
            setIsAuthenticated(true)
          }}
        />
        <AccessibilityModal
          open={openSettings}
          onClose={() => setOpenSettings(false)}
          t={t}
          language={prefs.language}
          theme={prefs.theme}
          font={prefs.font}
          textSize={prefs.textSize}
          onLanguageChange={prefs.setLanguage}
          onThemeChange={prefs.setTheme}
          onFontChange={prefs.setFont}
          onTextSizeChange={prefs.setTextSize}
        />
      </>
    )
  }

  // Calm loading screen while hydrating user's AWS DynamoDB partition
  if (AWS_ENABLED && (hydrating || !hydrated)) {
    return (
      <div className="relative flex min-h-screen flex-col items-center justify-center bg-[var(--color-background)] text-[var(--color-text)] px-6">
        <FloatingBubbles />
        <div className="relative z-10 flex flex-col items-center gap-4 text-center">
          <BrandLogoIcon size={64} />
          <p className="font-editorial text-[22px] text-[var(--color-text)]">
            {prefs.language === 'hi'
              ? 'आपका परिवार डेटा लोड हो रहा है…'
              : 'Loading your family workspace…'}
          </p>
          <p className="text-[13px] text-[var(--color-muted-text)]">
            {userEmail || 'Amazon Cognito · DynamoDB'}
          </p>
        </div>
      </div>
    )
  }

  // Dedicated Onboarding Flow for brand-new AWS users (no household members yet)
  if (AWS_ENABLED && hydrated && members.length === 0) {
    return (
      <OnboardingView
        t={t}
        language={prefs.language}
        userEmail={userEmail}
        initialHouseholdName={householdName}
        onLanguageChange={prefs.setLanguage}
        onSignOut={handleSignOut}
        onComplete={async ({ householdName: newHousehold, primaryPhone, location, member }) => {
          await ashApi.updateHousehold({
            name: newHousehold,
            primaryPhone,
            language: prefs.language,
          })
          if (location) {
            saveWeatherLocation(location)
            setWeatherLocation(location)
            setLocCityDraft(location.city)
            fetchLiveWeatherAndAqi(location)
              .then((snap) => setLiveWeather(snap))
              .catch(() => {})
          }
          const created = await ashApi.create<FamilyMember>('members', member)
          setHouseholdName(newHousehold)
          setMembers([created.item])
          setSelectedMemberId('all')
          setSection('overview')
          notify(
            prefs.language === 'hi'
              ? `${newHousehold} तैयार है।`
              : `${newHousehold} is ready.`
          )
        }}
      />
    )
  }

  const activeEmergencyId =
    emergencyMemberId ||
    members.find((m) => m.isSenior)?.id ||
    members[0]?.id ||
    ''

  const handleToggleMedicine = (id: string) => {
    setMedicines((prev) => {
      const next = prev.map((m) => (m.id === id ? { ...m, takenToday: !m.takenToday } : m))
      const updated = next.find((m) => m.id === id)
      if (updated && AWS_ENABLED) {
        ashApi
          .update('medicines', id, { takenToday: updated.takenToday })
          .catch((err) => syncError('Medicine update failed', err))
      }
      return next
    })
  }

  const handleToggleMedAlert = (id: string, channel: 'alexaAlert' | 'smsAlert') => {
    setMedicines((prev) => {
      const next = prev.map((m) => (m.id === id ? { ...m, [channel]: !m[channel] } : m))
      const updated = next.find((m) => m.id === id)
      if (updated && AWS_ENABLED) {
        ashApi
          .update('medicines', id, { [channel]: updated[channel] })
          .catch((err) => syncError('Alert toggle failed', err))
      }
      return next
    })
  }

  const handleAddMember = (member: FamilyMember) => {
    setMembers((prev) => [...prev, member])
    setSelectedMemberId(member.id)
    if (AWS_ENABLED) {
      ashApi
        .create('members', member)
        .catch((err) => syncError('Could not save member', err))
    }
    notify(`${member.name} added to ${householdName || 'household'}.`)
  }

  const handleSaveHouseholdName = (e: React.FormEvent) => {
    e.preventDefault()
    const clean = householdDraft.trim()
    if (!clean) return
    setHouseholdName(clean)
    if (AWS_ENABLED) {
      ashApi
        .updateHousehold({ name: clean, language: prefs.language })
        .catch((err) => syncError('Could not update household name', err))
    }
    setOpenHouseholdEdit(false)
    notify(`Household updated to ${clean}.`)
  }

  const handleUpdatePhoto = (memberId: string, photoUrl: string | undefined) => {
    setMembers((prev) => prev.map((m) => (m.id === memberId ? { ...m, photoUrl } : m)))
    setPhotoEditMember((curr) => (curr && curr.id === memberId ? { ...curr, photoUrl } : curr))
    if (AWS_ENABLED) {
      ashApi
        .update('members', memberId, { photoUrl: photoUrl || '' })
        .catch((err) => syncError('Could not update photo', err))
    }
    notify(photoUrl ? 'Member photo updated.' : 'Member photo removed.')
  }

  const handleAddQuickNote = (text: string, viaVoice: boolean) => {
    const targetMem =
      selectedMemberId === 'all'
        ? members[0]
        : members.find((m) => m.id === selectedMemberId) || members[0]
    const label = targetMem
      ? prefs.language === 'hi'
        ? targetMem.nameHi
        : targetMem.name
      : householdName || 'Household'

    setQuickNotes((prev) => [
      {
        id: uid('qn'),
        text,
        createdAt: 'Just now',
        memberName: label,
        viaVoice,
      },
      ...prev,
    ])
    if (AWS_ENABLED) {
      ashApi
        .interpretVoice({ text, language: prefs.language, memberId: targetMem?.id })
        .then((res) => {
          if (res?.reply) notify(res.reply)
        })
        .catch((err) => syncError('Voice note sync failed', err))
      return
    }
    notify(viaVoice ? t.voiceFallbackNote : 'Health note saved.')
  }

  const handleSimulateAlert = (rule: AlertRule, channel: 'Alexa' | 'SMS' | 'Email') => {
    const mem = members.find((m) => m.id === rule.memberId)
    const memberLabel = mem ? mem.name : householdName || 'Household'

    if (channel === 'SMS') {
      const targetPhone = rule.smsTarget || 'Phone number'
      const entry: AlertLogEntry = {
        id: uid('log'),
        timestamp: 'Just now',
        memberName: memberLabel,
        channel: 'SMS',
        message: `DEMO SMS to ${targetPhone}: ${rule.title}`,
        status: 'Demo',
      }
      setAlertLogs((prev) => [entry, ...prev])
      pushDashboardAlert({
        channel: 'SMS',
        title: `SMS Demo · ${targetPhone}`,
        memberName: memberLabel,
        message: `${rule.title} (SNS SMS delivery is in demo mode — shown here on dashboard.)`,
        isDemo: true,
      })
      return
    }

    if (channel === 'Alexa') {
      const configuredDevice =
        alexaDevices.find((d) => d.configured && d.name.toLowerCase() === rule.alexaDevice.toLowerCase()) ||
        alexaDevices.find((d) => d.configured)

      if (!configuredDevice) {
        const entry: AlertLogEntry = {
          id: uid('log'),
          timestamp: 'Just now',
          memberName: memberLabel,
          channel: 'Alexa',
          message: `DEMO Alexa (no device configured): ${rule.title}`,
          status: 'Demo',
        }
        setAlertLogs((prev) => [entry, ...prev])
        pushDashboardAlert({
          channel: 'Alexa',
          title: 'Alexa not configured (Demo)',
          memberName: memberLabel,
          message: `${rule.title} — Add an Alexa device to configure voice reminders.`,
          isDemo: true,
        })
        return
      }

      const entry: AlertLogEntry = {
        id: uid('log'),
        timestamp: 'Just now',
        memberName: memberLabel,
        channel: 'Alexa',
        message: `Announcement sent to ${configuredDevice.name}: ${rule.title}`,
        status: AWS_ENABLED ? 'Sent' : 'Demo',
      }
      setAlertLogs((prev) => [entry, ...prev])
      pushDashboardAlert({
        channel: 'Alexa',
        title: `Alexa · ${configuredDevice.name}`,
        memberName: memberLabel,
        message: rule.title,
        isDemo: !AWS_ENABLED,
      })
      if (AWS_ENABLED) {
        ashApi
          .sendAlert({
            memberName: memberLabel,
            title: rule.title,
            channel: 'Alexa',
          })
          .catch(() => {
            // Dashboard notification already shown; ignore backend webhook error silently
          })
      }
      return
    }

    // Channel === 'Email' (Lambda + SMTP / Nodemailer)
    const toEmail = (rule.emailTarget || userEmail || '').trim()
    if (!toEmail) {
      pushDashboardAlert({
        channel: 'Email',
        title: 'Add email address',
        memberName: memberLabel,
        message: 'Edit or add an alert rule with a target email address for SMTP delivery.',
        isDemo: true,
      })
      return
    }

    if (AWS_ENABLED) {
      ashApi
        .sendEmailAlert({
          toEmail,
          memberName: memberLabel,
          subject: `Ashwini Kumar Shivir Health Alert: ${rule.title}`,
          message: `Reminder for ${memberLabel} (${rule.triggerType} · ${rule.schedule}): ${rule.title}`,
          priority: rule.triggerType === 'Emergency' ? 'urgent' : 'normal',
        })
        .then(() => {
          setAlertLogs((prev) => [
            {
              id: uid('log'),
              timestamp: 'Just now',
              memberName: memberLabel,
              channel: 'Email',
              message: `SMTP email sent to ${toEmail}: ${rule.title}`,
              status: 'Sent',
            },
            ...prev,
          ])
          pushDashboardAlert({
            channel: 'Email',
            title: `Email sent · ${toEmail}`,
            memberName: memberLabel,
            message: `${rule.title} delivered via SMTP (Nodemailer).`,
            isDemo: false,
          })
        })
        .catch(() => {
          setAlertLogs((prev) => [
            {
              id: uid('log'),
              timestamp: 'Just now',
              memberName: memberLabel,
              channel: 'Email',
              message: `DEMO email to ${toEmail} (live email pending setup): ${rule.title}`,
              status: 'Demo',
            },
            ...prev,
          ])
          pushDashboardAlert({
            channel: 'Email',
            title: `Email Demo · ${toEmail}`,
            memberName: memberLabel,
            message: `${rule.title} — Shown here as a demo until the mail server is connected.`,
            isDemo: true,
          })
        })
      return
    }

    setAlertLogs((prev) => [
      {
        id: uid('log'),
        timestamp: 'Just now',
        memberName: memberLabel,
        channel: 'Email',
        message: `DEMO email to ${toEmail}: ${rule.title}`,
        status: 'Demo',
      },
      ...prev,
    ])
    pushDashboardAlert({
      channel: 'Email',
      title: `Email Demo · ${toEmail}`,
      memberName: memberLabel,
      message: `${rule.title} (shown in demo mode on dashboard).`,
      isDemo: true,
    })
  }

  const handleBroadcastSos = (member: FamilyMember) => {
    const normalizedPhone = toE164Phone(member.emergencyPhone)
    const entry: AlertLogEntry = {
      id: uid('log'),
      timestamp: 'Just now',
      memberName: member.name,
      channel: 'Alexa + SMS',
      message: `DEMO EMERGENCY SOS for ${member.name}. Contact kept: ${normalizedPhone || member.emergencyPhone}.`,
      status: 'Demo',
    }
    setAlertLogs((prev) => [entry, ...prev])
    pushDashboardAlert({
      channel: 'SOS',
      title: `Emergency SOS · ${member.name}`,
      memberName: member.name,
      message: `Demo alert shown on dashboard (phone ${normalizedPhone || member.emergencyPhone || 'kept for reference'}).`,
      isDemo: true,
      urgent: true,
    })
    if (AWS_ENABLED && userEmail) {
      ashApi
        .sendEmailAlert({
          toEmail: userEmail,
          memberName: member.name,
          subject: `URGENT SOS Alert: ${member.name}`,
          message: `Emergency SOS was triggered for ${member.name}. Emergency contact: ${normalizedPhone || member.emergencyPhone || 'N/A'}.`,
          priority: 'urgent',
        })
        .catch(() => {
          // SMTP handler may not be deployed yet; dashboard DEMO banner already shown
        })
    }
  }

  const dispatchBackendOrDemoAlert = (
    memberName: string,
    title: string,
    message: string,
    urgent?: boolean
  ) => {
    const channelLabel = urgent ? 'SOS' : 'Email'
    const logChannel = urgent ? 'Alexa + SMS' : 'Email'

    if (AWS_ENABLED && userEmail) {
      ashApi
        .sendEmailAlert({
          toEmail: userEmail,
          memberName,
          subject: urgent ? `URGENT: ${title}` : `Ashwini Kumar Shivir Advisory: ${title}`,
          message,
          priority: urgent ? 'urgent' : 'normal',
        })
        .then(() => {
          setAlertLogs((prev) => [
            {
              id: uid('log'),
              timestamp: 'Just now',
              memberName,
              channel: logChannel,
              message: `SMTP email sent to ${userEmail}: ${title} — ${message}`,
              status: 'Sent',
            },
            ...prev,
          ])
          pushDashboardAlert({
            channel: channelLabel,
            title,
            memberName,
            message: `${message} (Sent to ${userEmail})`,
            isDemo: false,
            urgent,
          })
        })
        .catch(() => {
          setAlertLogs((prev) => [
            {
              id: uid('log'),
              timestamp: 'Just now',
              memberName,
              channel: logChannel,
              message: `DEMO alert: ${title} — ${message}`,
              status: 'Demo',
            },
            ...prev,
          ])
          pushDashboardAlert({
            channel: channelLabel,
            title,
            memberName,
            message,
            isDemo: true,
            urgent,
          })
        })
      return
    }

    setAlertLogs((prev) => [
      {
        id: uid('log'),
        timestamp: 'Just now',
        memberName,
        channel: logChannel,
        message: `DEMO alert: ${title} — ${message}`,
        status: 'Demo',
      },
      ...prev,
    ])
    pushDashboardAlert({
      channel: channelLabel,
      title,
      memberName,
      message,
      isDemo: true,
      urgent,
    })
  }

  const handleToggleCriticalCare = (memberId: string) => {
    setMembers((prev) => {
      const next = prev.map((m) =>
        m.id === memberId ? { ...m, criticalCare: !m.criticalCare } : m
      )
      const updated = next.find((m) => m.id === memberId)
      if (updated) {
        if (AWS_ENABLED) {
          ashApi
            .update('members', memberId, { criticalCare: updated.criticalCare })
            .catch((err) => syncError('Could not update critical care flag', err))
        }
        notify(
          updated.criticalCare
            ? `${updated.name} flagged for strict Critical Care.`
            : `${updated.name} returned to standard care.`
        )
      }
      return next
    })
  }

  const currentMember =
    selectedMemberId === 'all' ? null : members.find((m) => m.id === selectedMemberId) || null

  const handleSelectMemberFromSidebar = (memberId: string) => {
    setSelectedMemberId(memberId)
    if (memberId === 'all') {
      setSection('family')
      return
    }
    const clicked = members.find((m) => m.id === memberId)
    if (!clicked) return
    if (section === 'womens' && !clicked.womensTracking) {
      setSection('overview')
    } else if (section === 'senior' && !(clicked.isSenior || clicked.priority)) {
      setSection('overview')
    }
  }

  return (
    <SidebarProvider>
      <FloatingBubbles />
      <SnowOverlay enabled={snowEnabled} />
      <Sidebar>
        <SidebarHeader>
          <SidebarBrand language={prefs.language} onClick={() => setSection('overview')} />
        </SidebarHeader>

        <SidebarContent>
          {/* Household / All Family Switcher — opens dedicated Family bubble page */}
          <SidebarGroup label={householdName || t.familyMembers}>
            <SidebarMenuButton
              active={section === 'family'}
              icon={<Users className="h-4 w-4" strokeWidth={1.65} />}
              label={t.allFamily}
              trailing={String(members.length)}
              onClick={() => handleSelectMemberFromSidebar('all')}
            />
            <SidebarMenuButton
              icon={<Plus className="h-4 w-4" strokeWidth={1.65} />}
              label={t.addMember}
              onClick={() => setOpenAddMember(true)}
            />
            <SidebarMenuButton
              icon={<UserRound className="h-4 w-4" strokeWidth={1.65} />}
              label={prefs.language === 'hi' ? 'परिवार का नाम बदलें' : 'Rename household'}
              onClick={() => {
                setHouseholdDraft(householdName)
                setOpenHouseholdEdit(true)
              }}
            />
          </SidebarGroup>

          {/* Main Sections */}
          <SidebarGroup label={prefs.language === 'hi' ? 'डैशबोर्ड' : 'Workspace'}>
            {coreNav.map((item) => {
              const Icon = item.icon
              return (
                <SidebarMenuButton
                  key={item.id}
                  active={section === item.id}
                  icon={<Icon className="h-4 w-4" strokeWidth={1.65} />}
                  label={item.label}
                  onClick={() => setSection(item.id)}
                />
              )
            })}
          </SidebarGroup>

          {/* Dedicated Care Modes */}
          <SidebarGroup label={prefs.language === 'hi' ? 'विशेष देखभाल मोड' : 'Care modes'}>
            {careModesNav.map((item) => {
              const Icon = item.icon
              if (item.id === 'winter') {
                const isActive = section === 'winter'
                return (
                  <GlowFrame
                    key={item.id}
                    colors={WINTER_BLUE_COLORS}
                    mode="rotate"
                    blur="soft"
                    duration={4.5}
                    borderWidth={1.5}
                    className="my-0.5 rounded-[15px]"
                  >
                    <SidebarMenuButton
                      active={isActive}
                      icon={
                        <Icon
                          className={cn(
                            'h-4 w-4',
                            isActive ? 'text-[#7DD3FC]' : 'text-[#0EA5E9]'
                          )}
                          strokeWidth={1.9}
                        />
                      }
                      label={item.label}
                      onClick={() => setSection(item.id)}
                      className={cn(
                        'rounded-[13.5px]',
                        isActive
                          ? 'bg-[var(--color-accent)] text-[var(--color-on-accent)]'
                          : 'bg-[var(--color-surface-solid)] text-[var(--color-text)] hover:bg-[var(--color-surface-solid)]'
                      )}
                    />
                  </GlowFrame>
                )
              }
              return (
                <SidebarMenuButton
                  key={item.id}
                  active={section === item.id}
                  icon={<Icon className="h-4 w-4" strokeWidth={1.65} />}
                  label={item.label}
                  onClick={() => setSection(item.id)}
                />
              )
            })}
          </SidebarGroup>
        </SidebarContent>

        <SidebarFooter className="grid gap-1">
          <SidebarMenuButton
            icon={<AlertTriangle className="h-4 w-4 text-[var(--color-urgent)]" strokeWidth={1.75} />}
            label={t.emergencyMode}
            onClick={() => setEmergencyMemberId(activeEmergencyId)}
            className="text-[var(--color-urgent)] hover:bg-[var(--color-urgent-soft)] hover:text-[var(--color-urgent)]"
          />
          <SidebarMenuButton
            icon={<SlidersHorizontal className="h-4 w-4" strokeWidth={1.65} />}
            label={t.displaySettings}
            onClick={() => setOpenSettings(true)}
          />
          <SidebarMenuButton
            icon={<LogOut className="h-4 w-4" strokeWidth={1.65} />}
            label={t.signOut}
            onClick={handleSignOut}
          />
        </SidebarFooter>
      </Sidebar>

      <SidebarInset className="relative z-10 min-h-screen">
        {/* Seamless fading sticky top bar — zero box border or cut line */}
        <header className="ash-sticky-header sticky top-0 z-30 flex h-[72px] shrink-0 items-center justify-between gap-3 px-4 pb-2 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <SidebarTrigger />
            <div className="flex min-w-0 items-center gap-2 text-[14px]">
              <span className="font-medium text-[var(--color-text)] truncate">
                {activeSectionLabel}
              </span>
              {currentMember && (
                <>
                  <span className="text-[var(--color-text-secondary)]">/</span>
                  <span className="inline-flex min-w-0 items-center gap-1.5 text-[var(--color-muted-text)]">
                    <MemberAvatar member={currentMember} size="xs" />
                    <span className="truncate">
                      {(prefs.language === 'hi' ? currentMember.nameHi : currentMember.name).split(' ')[0]}
                    </span>
                  </span>
                </>
              )}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setLocCityDraft(weatherLocation?.city || liveWeather?.city || '')
                setLocModalError('')
                setOpenLocationModal(true)
              }}
              aria-label={prefs.language === 'hi' ? 'स्थान बदलें' : 'Change weather location'}
              className="max-w-[175px] shrink-0 px-2.5"
            >
              <MapPin className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate hidden sm:inline">
                {liveWeather
                  ? `${liveWeather.city} · ${liveWeather.temperatureC}°`
                  : weatherLocation?.city || (prefs.language === 'hi' ? 'स्थान' : 'Location')}
              </span>
            </Button>
            {userEmail && (
              <span className="hidden max-w-[180px] truncate text-[12px] text-[var(--color-text-secondary)] md:inline">
                {userEmail}
              </span>
            )}
            <Button
              variant={snowEnabled ? 'primary' : 'secondary'}
              size="sm"
              onClick={() => setSnowEnabled((prev) => !prev)}
              aria-pressed={snowEnabled}
              aria-label={snowEnabled ? 'Turn snow animation off' : 'Turn snow animation on'}
              title={snowEnabled ? 'Snow: On (click to turn off)' : 'Snow: Off (click to turn on)'}
              className="shrink-0 px-2.5"
            >
              <Snowflake className="h-3.5 w-3.5" />
              <span className="hidden xl:inline">{snowEnabled ? 'Snow On' : 'Snow Off'}</span>
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => prefs.setLanguage(prefs.language === 'en' ? 'hi' : 'en')}
              className="px-2.5"
            >
              {prefs.language === 'en' ? 'हिं' : 'EN'}
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setOpenSettings(true)}
              aria-label={t.displaySettings}
              className="hidden sm:inline-flex shrink-0"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span className="hidden xl:inline">{t.displaySettings}</span>
            </Button>
          </div>
        </header>

        {/* Main Workspace */}
        <main className="mx-auto w-full min-w-0 max-w-[1180px] flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8 lg:py-9 pb-10">
          {section === 'family' && (
            <FamilyView
              t={t}
              language={prefs.language}
              householdName={householdName}
              members={members}
              medicines={medicines}
              records={records}
              allergies={allergies}
              conditions={conditions}
              onSelectMember={(id) => {
                setSelectedMemberId(id)
                setSection('overview')
              }}
              onEditPhoto={(m) => setPhotoEditMember(m)}
              onAddMember={() => setOpenAddMember(true)}
              onOpenEmergency={(id) => setEmergencyMemberId(id)}
            />
          )}

          {section === 'overview' && (
            <OverviewView
              t={t}
              language={prefs.language}
              members={members}
              selectedMemberId={selectedMemberId}
              medicines={medicines}
              records={records}
              doctors={doctors}
              allergies={allergies}
              alertRules={alertRules}
              quickNotes={quickNotes}
              onAddQuickNote={handleAddQuickNote}
              onToggleMedicineTaken={handleToggleMedicine}
              onSelectMember={(id) => setSelectedMemberId(id)}
              onEditPhoto={(m) => setPhotoEditMember(m)}
              onNavigate={(next) => {
                setSection(next)
              }}
              onOpenEmergency={(id) => setEmergencyMemberId(id)}
            />
          )}

          {section === 'medicines' && (
            <MedicinesView
              t={t}
              language={prefs.language}
              members={members}
              selectedMemberId={selectedMemberId}
              medicines={medicines}
              onToggleTaken={handleToggleMedicine}
              onToggleAlert={handleToggleMedAlert}
              onAddMedicine={(med) => {
                setMedicines((prev) => [med, ...prev])
                if (AWS_ENABLED) {
                  ashApi
                    .create('medicines', med)
                    .catch((err) => syncError('Could not save medicine', err))
                }
                notify(`${med.name} added.`)
              }}
              onDeleteMedicine={(id) => {
                setMedicines((prev) => prev.filter((m) => m.id !== id))
                if (AWS_ENABLED) {
                  ashApi
                    .remove('medicines', id)
                    .catch((err) => syncError('Could not delete medicine', err))
                }
                notify('Medicine removed — analytics updated.')
              }}
            />
          )}

          {section === 'records' && (
            <RecordsView
              t={t}
              language={prefs.language}
              members={members}
              selectedMemberId={selectedMemberId}
              records={records}
              onAddRecord={(rec) => {
                setRecords((prev) => [rec, ...prev])
                if (AWS_ENABLED) {
                  ashApi
                    .create('records', rec)
                    .catch((err) => syncError('Could not save record', err))
                }
                notify(`${rec.title} saved.`)
              }}
              onUpdateRecord={(id, patch) => {
                setRecords((prev) =>
                  prev.map((r) => (r.id === id ? { ...r, ...patch } : r))
                )
                if (AWS_ENABLED) {
                  ashApi
                    .update('records', id, patch)
                    .catch((err) => syncError('Could not update record', err))
                }
                notify('Extracted lab data saved — graphs updated.')
              }}
              onDeleteRecord={(id) => {
                setRecords((prev) => prev.filter((r) => r.id !== id))
                if (AWS_ENABLED) {
                  ashApi
                    .remove('records', id)
                    .catch((err) => syncError('Could not delete record', err))
                }
                notify('Record removed — analytics updated.')
              }}
              onAddVital={(memberId, point) => {
                setVitalsMap((prev) => ({
                  ...prev,
                  [memberId]: [...(prev[memberId] || []), point],
                }))
                if (AWS_ENABLED) {
                  ashApi
                    .create('vitals', { memberId, ...point })
                    .catch((err) => syncError('Could not save vital reading', err))
                }
              }}
              onAddAllergy={(a) => {
                setAllergies((prev) => [a, ...prev])
                if (AWS_ENABLED) {
                  ashApi
                    .create('allergies', a)
                    .catch((err) => syncError('Could not save allergy', err))
                }
              }}
              onAddMedicine={(med) => {
                setMedicines((prev) => [med, ...prev])
                if (AWS_ENABLED) {
                  ashApi
                    .create('medicines', med)
                    .catch((err) => syncError('Could not save medicine', err))
                }
              }}
            />
          )}

          {section === 'doctors' && (
            <DoctorsView
              t={t}
              language={prefs.language}
              members={members}
              selectedMemberId={selectedMemberId}
              doctors={doctors}
              onAddDoctor={(doc) => {
                setDoctors((prev) => [doc, ...prev])
                if (AWS_ENABLED) {
                  ashApi
                    .create('doctors', doc)
                    .catch((err) => syncError('Could not save doctor', err))
                }
                notify(`${doc.name} added.`)
              }}
              onDeleteDoctor={(id) => {
                setDoctors((prev) => prev.filter((d) => d.id !== id))
                if (AWS_ENABLED) {
                  ashApi
                    .remove('doctors', id)
                    .catch((err) => syncError('Could not delete doctor', err))
                }
                notify('Doctor removed.')
              }}
            />
          )}

          {section === 'conditions' && (
            <ConditionsView
              t={t}
              language={prefs.language}
              members={members}
              selectedMemberId={selectedMemberId}
              allergies={allergies}
              conditions={conditions}
              onAddAllergy={(a) => {
                setAllergies((prev) => [a, ...prev])
                if (AWS_ENABLED) {
                  ashApi
                    .create('allergies', a)
                    .catch((err) => syncError('Could not save allergy', err))
                }
                notify(`Allergy recorded: ${a.allergen}.`)
              }}
              onDeleteAllergy={(id) => {
                setAllergies((prev) => prev.filter((a) => a.id !== id))
                if (AWS_ENABLED) {
                  ashApi
                    .remove('allergies', id)
                    .catch((err) => syncError('Could not delete allergy', err))
                }
                notify('Allergy removed.')
              }}
              onAddCondition={(c) => {
                setConditions((prev) => [c, ...prev])
                if (AWS_ENABLED) {
                  ashApi
                    .create('conditions', c)
                    .catch((err) => syncError('Could not save condition', err))
                }
                notify(`Condition recorded: ${c.name}.`)
              }}
              onDeleteCondition={(id) => {
                setConditions((prev) => prev.filter((c) => c.id !== id))
                if (AWS_ENABLED) {
                  ashApi
                    .remove('conditions', id)
                    .catch((err) => syncError('Could not delete condition', err))
                }
                notify('Condition removed.')
              }}
            />
          )}

          {section === 'analytics' && (
            <AnalyticsView
              t={t}
              language={prefs.language}
              awsMode={AWS_ENABLED}
              members={members}
              selectedMemberId={selectedMemberId}
              onSelectMember={(id) => setSelectedMemberId(id)}
              medicines={medicines}
              vitalsMap={vitalsMap}
              records={records}
              onAddVital={(memberId, point) => {
                setVitalsMap((prev) => ({
                  ...prev,
                  [memberId]: [...(prev[memberId] || []), point],
                }))
                if (AWS_ENABLED) {
                  ashApi
                    .create('vitals', { memberId, ...point })
                    .catch((err) => syncError('Could not save vital reading', err))
                }
                notify('Reading saved — charts updated.')
              }}
            />
          )}

          {section === 'alerts' && (
            <AlertsView
              t={t}
              language={prefs.language}
              members={members}
              selectedMemberId={selectedMemberId}
              alertRules={alertRules}
              alertLogs={alertLogs}
              alexaDevices={alexaDevices}
              defaultEmail={userEmail}
              onToggleRule={(id, field) => {
                setAlertRules((prev) => {
                  const next = prev.map((r) => (r.id === id ? { ...r, [field]: !r[field] } : r))
                  const updated = next.find((r) => r.id === id)
                  if (updated && AWS_ENABLED) {
                    ashApi
                      .update('alerts', id, { [field]: updated[field] })
                      .catch((err) => syncError('Could not update alert rule', err))
                  }
                  return next
                })
              }}
              onAddRule={(rule) => {
                setAlertRules((prev) => [rule, ...prev])
                if (AWS_ENABLED) {
                  ashApi
                    .create('alerts', rule)
                    .catch((err) => syncError('Could not save alert rule', err))
                }
                notify(`Alert rule added: ${rule.title}.`)
              }}
              onDeleteRule={(id) => {
                setAlertRules((prev) => prev.filter((r) => r.id !== id))
                if (AWS_ENABLED) {
                  ashApi
                    .remove('alerts', id)
                    .catch((err) => syncError('Could not delete alert rule', err))
                }
                notify('Alert rule removed.')
              }}
              onSimulateAlert={handleSimulateAlert}
              onAddAlexaDevice={(device) => {
                setAlexaDevices((prev) => [device, ...prev])
                notify(
                  device.configured
                    ? `Alexa device "${device.name}" configured.`
                    : `Alexa device "${device.name}" saved (Demo mode).`
                )
              }}
              onToggleAlexaDevice={(id) => {
                setAlexaDevices((prev) =>
                  prev.map((d) => (d.id === id ? { ...d, configured: !d.configured } : d))
                )
              }}
              onDeleteAlexaDevice={(id) => {
                setAlexaDevices((prev) => prev.filter((d) => d.id !== id))
                notify('Alexa device removed.')
              }}
              onTestAlexaDevice={(dev) => {
                const label = householdName || 'Household'
                setAlertLogs((prev) => [
                  {
                    id: uid('log'),
                    timestamp: 'Just now',
                    memberName: label,
                    channel: 'Alexa',
                    message: dev.configured
                      ? `Test voice announcement on ${dev.name}.`
                      : `DEMO Alexa test (${dev.name} not configured yet).`,
                    status: dev.configured && AWS_ENABLED ? 'Sent' : 'Demo',
                  },
                  ...prev,
                ])
                pushDashboardAlert({
                  channel: 'Alexa',
                  title: dev.configured ? `Alexa · ${dev.name}` : `Alexa not configured (Demo)`,
                  memberName: label,
                  message: dev.configured
                    ? `Test reminder played for ${dev.room}.`
                    : `${dev.name} is paused — enable it to configure voice reminders.`,
                  isDemo: !dev.configured || !AWS_ENABLED,
                })
              }}
            />
          )}

          {section === 'womens' && (
            <WomensHealthView
              t={t}
              language={prefs.language}
              members={members}
              selectedMemberId={selectedMemberId}
              cycles={cycles}
              onAddCycle={(log) => {
                setCycles((prev) => [log, ...prev])
                if (AWS_ENABLED) {
                  ashApi
                    .create('cycles', log)
                    .catch((err) => syncError('Could not save cycle log', err))
                }
                notify('Cycle entry logged.')
              }}
            />
          )}

          {section === 'senior' && (
            <SeniorModeView
              t={t}
              language={prefs.language}
              members={members}
              selectedMemberId={selectedMemberId}
              medicines={medicines}
              allergies={allergies}
              doctors={doctors}
              vitalsMap={vitalsMap}
              onToggleTaken={handleToggleMedicine}
              onOpenEmergency={(id) => setEmergencyMemberId(id)}
              onSwitchLargeText={() => {
                prefs.setTextSize('xl')
                notify('Text size set to Senior XL.')
              }}
            />
          )}
          {section === 'critical' && (
            <CriticalCareView
              language={prefs.language}
              members={members}
              conditions={conditions}
              allergies={allergies}
              medicines={medicines}
              vitalsMap={vitalsMap}
              liveWeather={liveWeather}
              onToggleCriticalCare={handleToggleCriticalCare}
              onAddVital={(memberId, point) => {
                setVitalsMap((prev) => ({
                  ...prev,
                  [memberId]: [...(prev[memberId] || []), point],
                }))
                if (AWS_ENABLED) {
                  ashApi
                    .create('vitals', { memberId, ...point })
                    .catch((err) => syncError('Could not save vital reading', err))
                }
                notify('Critical vital reading saved.')
              }}
              onOpenEmergency={(id) => setEmergencyMemberId(id)}
              onSendAlert={(memberName, title, message, urgent) =>
                dispatchBackendOrDemoAlert(memberName, title, message, urgent)
              }
            />
          )}

          {section === 'winter' && (
            <WinterSpecialView
              language={prefs.language}
              members={members}
              conditions={conditions}
              medicines={medicines}
              records={records}
              vitalsMap={vitalsMap}
              liveWeather={liveWeather}
              snowEnabled={snowEnabled}
              onToggleSnow={() => setSnowEnabled((prev) => !prev)}
              onWeatherChange={(snap) => {
                setLiveWeather(snap)
                const loc: SavedWeatherLocation = {
                  city: snap.city,
                  country: snap.country,
                  latitude: snap.latitude,
                  longitude: snap.longitude,
                }
                saveWeatherLocation(loc)
                setWeatherLocation(loc)
              }}
              onNavigate={(next) => setSection(next)}
              onOpenEmergency={(id) => setEmergencyMemberId(id)}
              onSendWinterAdvisory={(title, message, urgent) =>
                dispatchBackendOrDemoAlert(
                  householdName || 'Household',
                  title,
                  message,
                  urgent
                )
              }
            />
          )}
        </main>

        {/* Seamless fading sticky footer — zero box border or cut line */}
        <footer className="ash-sticky-footer pointer-events-none sticky bottom-0 z-20 mt-auto shrink-0 pt-5">
          <div className="pointer-events-auto mx-auto flex max-w-[1180px] flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 pb-3 text-[11.5px] sm:text-[12px] text-[var(--color-text-secondary)] sm:px-6 lg:px-8">
            <span className="font-brand text-[11.5px] sm:text-[12px] tracking-[0.06em] uppercase text-[var(--color-text)]">
              {t.brand}
            </span>
            <span className="truncate max-w-full">
              {AWS_ENABLED
                ? 'Connected to AWS · Cognito · DynamoDB · S3 · BDA / SMTP ready'
                : t.demoNotice}
            </span>
          </div>
        </footer>
      </SidebarInset>

      {/* Modals */}
      <AccessibilityModal
        open={openSettings}
        onClose={() => setOpenSettings(false)}
        t={t}
        language={prefs.language}
        theme={prefs.theme}
        font={prefs.font}
        textSize={prefs.textSize}
        onLanguageChange={prefs.setLanguage}
        onThemeChange={prefs.setTheme}
        onFontChange={prefs.setFont}
        onTextSizeChange={prefs.setTextSize}
      />

      <AddMemberModal
        open={openAddMember}
        onClose={() => setOpenAddMember(false)}
        t={t}
        onAdd={handleAddMember}
      />

      <Modal
        open={openLocationModal}
        onClose={() => setOpenLocationModal(false)}
        title={prefs.language === 'hi' ? 'मौसम स्थान बदलें' : 'Change weather location'}
        subtitle={
          prefs.language === 'hi'
            ? 'Open-Meteo से लाइव तापमान, AQI और शीतकालीन अलर्ट इस स्थान के आधार पर अपडेट होंगे।'
            : 'Updates live Open-Meteo temperature, AQI, Winter Special, and Critical Care alerts.'
        }
      >
        <form onSubmit={handleSaveLocationCity} className="grid gap-4">
          <Field label={prefs.language === 'hi' ? 'शहर का नाम' : 'City name'}>
            <Input
              value={locCityDraft}
              onChange={(e) => {
                setLocCityDraft(e.target.value)
                setLocModalError('')
              }}
              placeholder="e.g. New Delhi, Jaipur, Shimla, Mumbai"
            />
          </Field>
          {locModalError && (
            <p role="alert" className="text-[13px] text-[var(--color-urgent)]">
              {locModalError}
            </p>
          )}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--color-border)] pt-4">
            <Button
              type="button"
              variant="secondary"
              disabled={locModalLoading}
              onClick={handleUseGpsInModal}
            >
              {locModalLoading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <LocateFixed className="h-4 w-4" />
              )}
              {prefs.language === 'hi' ? 'GPS उपयोग करें' : 'Use GPS'}
            </Button>
            <div className="flex gap-2">
              <Button variant="secondary" type="button" onClick={() => setOpenLocationModal(false)}>
                {t.cancel}
              </Button>
              <Button variant="primary" type="submit" disabled={locModalLoading}>
                {locModalLoading ? 'Updating…' : t.save}
              </Button>
            </div>
          </div>
        </form>
      </Modal>

      <Modal
        open={openHouseholdEdit}
        onClose={() => setOpenHouseholdEdit(false)}
        title={prefs.language === 'hi' ? 'परिवार का नाम' : 'Household name'}
        subtitle={
          prefs.language === 'hi'
            ? 'यह नाम आपके पूरे परिवार के डैशबोर्ड और DynamoDB रिकॉर्ड से जुड़ता है।'
            : 'Identifies your shared household workspace in Amazon DynamoDB.'
        }
      >
        <form onSubmit={handleSaveHouseholdName} className="grid gap-4">
          <Field label={prefs.language === 'hi' ? 'परिवार / घर का नाम' : 'Household name'}>
            <Input
              required
              value={householdDraft}
              onChange={(e) => setHouseholdDraft(e.target.value)}
              placeholder="e.g. Patel Family"
            />
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setOpenHouseholdEdit(false)}>
              {t.cancel}
            </Button>
            <Button variant="primary" type="submit">
              {t.save}
            </Button>
          </div>
        </form>
      </Modal>

      <MemberPhotoModal
        member={photoEditMember}
        language={prefs.language}
        onClose={() => setPhotoEditMember(null)}
        onUpdatePhoto={handleUpdatePhoto}
      />

      <EmergencyModal
        open={emergencyMemberId !== null}
        onClose={() => setEmergencyMemberId(null)}
        t={t}
        language={prefs.language}
        awsMode={AWS_ENABLED}
        members={members}
        initialMemberId={activeEmergencyId}
        allergies={allergies}
        conditions={conditions}
        medicines={medicines}
        onBroadcastSos={handleBroadcastSos}
      />

      {/* Brief, crisp in-dashboard alert notifications (Demo SNS / Unconfigured Alexa / SES / SOS) */}
      {dashboardAlerts.length > 0 && (
        <div
          aria-live="polite"
          className="pointer-events-none fixed right-4 top-20 z-[10000] flex w-[calc(100vw-2rem)] max-w-[360px] flex-col gap-2.5 sm:right-6"
        >
          {dashboardAlerts.map((item) => {
            const Icon =
              item.channel === 'Alexa'
                ? Volume2
                : item.channel === 'Email'
                ? Mail
                : item.channel === 'SOS'
                ? AlertTriangle
                : MessageSquare
            return (
              <div
                key={item.id}
                role="status"
                className={`demo-alert-card pointer-events-auto relative overflow-hidden rounded-[18px] border bg-[var(--color-surface-solid)] p-4 ${
                  item.urgent
                    ? 'border-[var(--color-urgent)]'
                    : 'border-[var(--color-border)]'
                }`}
              >
                <div className="flex items-start gap-3">
                  <span
                    className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] ${
                      item.urgent
                        ? 'bg-[var(--color-urgent-soft)] text-[var(--color-urgent)]'
                        : 'bg-[var(--color-control-bg)] text-[var(--color-text)]'
                    }`}
                  >
                    <Icon className="h-4 w-4" strokeWidth={2} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[13.5px] font-semibold text-[var(--color-text)] truncate">
                        {item.title}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10.5px] font-semibold uppercase tracking-[0.06em] ${
                          item.isDemo
                            ? 'bg-[var(--color-control-bg)] text-[var(--color-text)]'
                            : 'bg-[var(--color-olive-soft)] text-[var(--color-olive-muted)]'
                        }`}
                      >
                        {item.isDemo ? 'DEMO' : 'SENT'}
                      </span>
                    </div>
                    <p className="mt-1 text-[12.5px] leading-[18px] text-[var(--color-muted-text)]">
                      {item.message}
                    </p>
                  </div>
                  <button
                    type="button"
                    aria-label="Dismiss notification"
                    onClick={() =>
                      setDashboardAlerts((prev) => prev.filter((a) => a.id !== item.id))
                    }
                    className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[var(--color-muted-text)] hover:bg-[var(--color-control-bg)] hover:text-[var(--color-text)] cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
                <div
                  className={`demo-alert-progress absolute bottom-0 left-0 h-[3px] w-full ${
                    item.urgent ? 'bg-[var(--color-urgent)]' : 'bg-[var(--color-accent)]'
                  }`}
                />
              </div>
            )
          })}
        </div>
      )}

      {toast && (
        <div
          role="status"
          className="panel-enter fixed bottom-14 left-1/2 z-50 -translate-x-1/2 rounded-[14px] bg-[var(--color-accent)] px-4 py-2 text-[13px] font-medium text-[var(--color-on-accent)] shadow-[var(--shadow-modal)] whitespace-nowrap"
        >
          {toast}
        </div>
      )}
    </SidebarProvider>
  )
}
