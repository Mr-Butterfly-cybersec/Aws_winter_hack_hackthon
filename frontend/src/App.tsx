import { useEffect, useState } from 'react'
import {
  AlertTriangle,
  BarChart3,
  Bell,
  CalendarHeart,
  FileText,
  LayoutDashboard,
  LogOut,
  Pill,
  Plus,
  ShieldCheck,
  SlidersHorizontal,
  Stethoscope,
  UserRound,
  Users,
} from 'lucide-react'
import { BrandMark } from './components/ui/BrandMark'
import { FloatingBubbles } from './components/ui/FloatingBubbles'
import { ashApi, configureAuthTokenProvider, setActiveHouseholdId } from './services/api'
import { getIdToken, restoreSession, signIn, signOut } from './services/auth'
import { Field, Input, Modal } from './components/ui/primitives'
import { LoginView } from './components/LoginView'
import { AccessibilityModal } from './components/AccessibilityModal'
import { EmergencyModal } from './components/EmergencyModal'
import { AddMemberModal } from './components/AddMemberModal'
import { MemberPhotoModal } from './components/MemberPhotoModal'
import { OverviewView } from './components/views/OverviewView'
import { MedicinesView } from './components/views/MedicinesView'
import { RecordsView } from './components/views/RecordsView'
import { DoctorsView } from './components/views/DoctorsView'
import { ConditionsView } from './components/views/ConditionsView'
import { AnalyticsView } from './components/views/AnalyticsView'
import { AlertsView } from './components/views/AlertsView'
import { WomensHealthView } from './components/views/WomensHealthView'
import { SeniorModeView } from './components/views/SeniorModeView'
import { Button } from './components/ui/primitives'
import { MemberAvatar } from './components/ui/MemberAvatar'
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
  Allergy,
  AppSection,
  Condition,
  CycleLog,
  Doctor,
  FamilyMember,
  MedicalRecord,
  Medicine,
} from './types/health'

const AUTH_KEY = 'ash_demo_auth_v1'
const MEMBERS_KEY = 'ash_members_v3'
const HOUSEHOLD_KEY = 'ash_household_name_v1'
const DATA_KEY = 'ash_workspace_data_v1'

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
      title="Ashwini Kumar Shivir (ASH)"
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
      if (ashApi.isEnabled()) return Boolean(restoreSession())
      return localStorage.getItem(AUTH_KEY) === 'true'
    } catch {
      return false
    }
  })

  const [section, setSection] = useState<AppSection>('overview')
  const [selectedMemberId, setSelectedMemberId] = useState<string>('all')

  const [members, setMembers] = useState<FamilyMember[]>(() => {
    try {
      const raw = localStorage.getItem(MEMBERS_KEY)
      if (!raw) return SEED_MEMBERS
      const parsed = JSON.parse(raw)
      return Array.isArray(parsed) && parsed.length > 0 ? parsed : SEED_MEMBERS
    } catch {
      return SEED_MEMBERS
    }
  })
  const [medicines, setMedicines] = useState<Medicine[]>(() =>
    loadStored(`${DATA_KEY}_medicines`, SEED_MEDICINES)
  )
  const [records, setRecords] = useState<MedicalRecord[]>(() =>
    loadStored(`${DATA_KEY}_records`, SEED_RECORDS)
  )
  const [doctors, setDoctors] = useState<Doctor[]>(() =>
    loadStored(`${DATA_KEY}_doctors`, SEED_DOCTORS)
  )
  const [allergies, setAllergies] = useState<Allergy[]>(() =>
    loadStored(`${DATA_KEY}_allergies`, SEED_ALLERGIES)
  )
  const [conditions, setConditions] = useState<Condition[]>(() =>
    loadStored(`${DATA_KEY}_conditions`, SEED_CONDITIONS)
  )
  const [cycles, setCycles] = useState<CycleLog[]>(() =>
    loadStored(`${DATA_KEY}_cycles`, SEED_CYCLES)
  )
  const [alertRules, setAlertRules] = useState<AlertRule[]>(() =>
    loadStored(`${DATA_KEY}_alerts`, SEED_ALERT_RULES)
  )
  const [alertLogs, setAlertLogs] = useState<AlertLogEntry[]>(() =>
    loadStored(`${DATA_KEY}_alertLogs`, SEED_ALERT_LOGS)
  )
  const [quickNotes, setQuickNotes] = useState<
    Array<{ id: string; text: string; createdAt: string; memberName: string; viaVoice: boolean }>
  >(() =>
    loadStored(`${DATA_KEY}_notes`, [
      {
        id: 'qn-1',
        text: 'Dad morning BP reading: 127/78 mmHg before breakfast.',
        createdAt: 'Today, 08:12 AM',
        memberName: 'Rajesh Sharma',
        viaVoice: true,
      },
    ])
  )

  const [householdName, setHouseholdName] = useState<string>(() => {
    try {
      return localStorage.getItem(HOUSEHOLD_KEY) || 'Sharma Family'
    } catch {
      return 'Sharma Family'
    }
  })
  const [openHouseholdEdit, setOpenHouseholdEdit] = useState(false)
  const [householdDraft, setHouseholdDraft] = useState(householdName)

  const [openSettings, setOpenSettings] = useState(false)
  const [openAddMember, setOpenAddMember] = useState(false)
  const [photoEditMember, setPhotoEditMember] = useState<FamilyMember | null>(null)
  const [emergencyMemberId, setEmergencyMemberId] = useState<string | null>(null)
  const [toast, setToast] = useState<string | null>(null)

  // Restore a Cognito session and attach the auth token provider before any API call
  useEffect(() => {
    if (!ashApi.isEnabled()) return
    const session = restoreSession()
    if (!session) {
      setIsAuthenticated(false)
      return
    }
    configureAuthTokenProvider(getIdToken)
    setActiveHouseholdId(session.householdId)
  }, [])

  useEffect(() => {
    try {
      localStorage.setItem(AUTH_KEY, isAuthenticated ? 'true' : 'false')
    } catch {
      // ignore
    }
  }, [isAuthenticated])

  useEffect(() => {
    try {
      localStorage.setItem(HOUSEHOLD_KEY, householdName)
    } catch {
      // ignore
    }
  }, [householdName])

  useEffect(() => {
    try {
      localStorage.setItem(MEMBERS_KEY, JSON.stringify(members))
    } catch {
      // ignore quota errors
    }
  }, [members])

  useEffect(() => {
    try {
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
      // ignore quota errors
    }
  }, [medicines, records, doctors, allergies, conditions, cycles, alertRules, alertLogs, quickNotes])

  // Auto-hydrate from AWS DynamoDB once VITE_USE_AWS_BACKEND=true
  useEffect(() => {
    if (!isAuthenticated || !ashApi.isEnabled()) return
    let cancelled = false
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
    ]).then(([hh, mem, med, rec, doc, alg, con, cyc, alr]) => {
      if (cancelled) return
      if (hh.status === 'fulfilled' && hh.value.household?.name) {
        setHouseholdName(hh.value.household.name)
      }
      if (mem.status === 'fulfilled' && mem.value.items.length > 0) setMembers(mem.value.items)
      if (med.status === 'fulfilled' && med.value.items.length > 0) setMedicines(med.value.items)
      if (rec.status === 'fulfilled' && rec.value.items.length > 0) setRecords(rec.value.items)
      if (doc.status === 'fulfilled' && doc.value.items.length > 0) setDoctors(doc.value.items)
      if (alg.status === 'fulfilled' && alg.value.items.length > 0) setAllergies(alg.value.items)
      if (con.status === 'fulfilled' && con.value.items.length > 0) setConditions(con.value.items)
      if (cyc.status === 'fulfilled' && cyc.value.items.length > 0) setCycles(cyc.value.items)
      if (alr.status === 'fulfilled' && alr.value.items.length > 0) setAlertRules(alr.value.items)
    })
    return () => {
      cancelled = true
    }
  }, [isAuthenticated])

  const notify = (msg: string) => {
    setToast(msg)
    window.setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr))
    }, 3000)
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
  ]

  const activeSectionLabel =
    [...coreNav, ...careModesNav].find((n) => n.id === section)?.label || t.navOverview

  if (!isAuthenticated) {
    return (
      <>
        <LoginView
          t={t}
          language={prefs.language}
          theme={prefs.theme}
          font={prefs.font}
          textSize={prefs.textSize}
          awsMode={ashApi.isEnabled()}
          onOpenSettings={() => setOpenSettings(true)}
          onLanguageChange={prefs.setLanguage}
          onLogin={async (email, password) => {
            if (ashApi.isEnabled()) {
              if (!email || !password) {
                throw new Error(
                  prefs.language === 'hi'
                    ? 'कृपया Cognito ईमेल और पासवर्ड दर्ज करें।'
                    : 'Enter your Cognito email and password.'
                )
              }
              const session = await signIn(email, password)
              configureAuthTokenProvider(getIdToken)
              setActiveHouseholdId(session.householdId)
              setIsAuthenticated(true)
              notify(
                prefs.language === 'hi'
                  ? 'AWS वर्कस्पेस में साइन इन हो गया।'
                  : 'Signed in to AWS workspace.'
              )
              return
            }
            setIsAuthenticated(true)
            notify(
              prefs.language === 'hi'
                ? 'डेमो वर्कस्पेस में स्वागत है।'
                : 'Signed in to demo workspace.'
            )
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

  const activeEmergencyId =
    emergencyMemberId ||
    members.find((m) => m.isSenior)?.id ||
    members[0]?.id ||
    ''

  const handleToggleMedicine = (id: string) => {
    setMedicines((prev) => {
      const next = prev.map((m) => (m.id === id ? { ...m, takenToday: !m.takenToday } : m))
      const updated = next.find((m) => m.id === id)
      if (updated && ashApi.isEnabled()) {
        ashApi.update('medicines', id, { takenToday: updated.takenToday }).catch(console.error)
      }
      return next
    })
  }

  const handleToggleMedAlert = (id: string, channel: 'alexaAlert' | 'smsAlert') => {
    setMedicines((prev) => {
      const next = prev.map((m) => (m.id === id ? { ...m, [channel]: !m[channel] } : m))
      const updated = next.find((m) => m.id === id)
      if (updated && ashApi.isEnabled()) {
        ashApi.update('medicines', id, { [channel]: updated[channel] }).catch(console.error)
      }
      return next
    })
  }

  const handleAddMember = (member: FamilyMember) => {
    setMembers((prev) => [...prev, member])
    setSelectedMemberId(member.id)
    if (ashApi.isEnabled()) {
      ashApi.create('members', member).catch(console.error)
    }
    notify(`${member.name} added to ${householdName}.`)
  }

  const handleSaveHouseholdName = (e: React.FormEvent) => {
    e.preventDefault()
    const clean = householdDraft.trim()
    if (!clean) return
    setHouseholdName(clean)
    if (ashApi.isEnabled()) {
      ashApi.updateHousehold({ name: clean, language: prefs.language }).catch(console.error)
    }
    setOpenHouseholdEdit(false)
    notify(`Household updated to ${clean}.`)
  }

  const handleUpdatePhoto = (memberId: string, photoUrl: string | undefined) => {
    setMembers((prev) => prev.map((m) => (m.id === memberId ? { ...m, photoUrl } : m)))
    setPhotoEditMember((curr) => (curr && curr.id === memberId ? { ...curr, photoUrl } : curr))
    if (ashApi.isEnabled()) {
      ashApi.update('members', memberId, { photoUrl }).catch(console.error)
    }
    notify(photoUrl ? 'Member photo updated.' : 'Member photo removed.')
  }

  const handleAddQuickNote = (text: string, viaVoice: boolean) => {
    const targetMem =
      selectedMemberId === 'all'
        ? members[0]
        : members.find((m) => m.id === selectedMemberId) || members[0]
    setQuickNotes((prev) => [
      {
        id: uid('qn'),
        text,
        createdAt: 'Just now',
        memberName: prefs.language === 'hi' ? targetMem.nameHi : targetMem.name,
        viaVoice,
      },
      ...prev,
    ])
    if (ashApi.isEnabled()) {
      ashApi
        .interpretVoice({ text, language: prefs.language, memberId: targetMem.id })
        .catch(console.error)
    }
    notify(viaVoice ? t.voiceFallbackNote : 'Health note saved locally.')
  }

  const handleSimulateAlert = (rule: AlertRule, channel: 'Alexa' | 'SMS') => {
    const mem = members.find((m) => m.id === rule.memberId)
    setAlertLogs((prev) => [
      {
        id: uid('log'),
        timestamp: 'Just now',
        memberName: mem ? mem.name : householdName,
        channel,
        message: `${channel === 'Alexa' ? `Announcement on ${rule.alexaDevice}` : `SMS to ${rule.smsTarget}`}: ${rule.title}`,
        status: 'Simulated',
      },
      ...prev,
    ])
    if (ashApi.isEnabled()) {
      ashApi
        .sendAlert({
          memberName: mem ? mem.name : householdName,
          title: rule.title,
          channel,
          phoneNumber: rule.smsTarget.split(',')[0]?.trim(),
        })
        .catch(console.error)
    }
    notify(`${channel} test alert logged (demo mode).`)
  }

  const handleBroadcastSos = (member: FamilyMember) => {
    setAlertLogs((prev) => [
      {
        id: uid('log'),
        timestamp: 'Just now',
        memberName: member.name,
        channel: 'Alexa + SMS',
        message: `EMERGENCY SOS broadcast triggered for ${member.name}. Emergency contact notified: ${member.emergencyPhone}.`,
        status: 'Simulated',
      },
      ...prev,
    ])
    if (ashApi.isEnabled()) {
      ashApi
        .broadcastSos({
          memberName: member.name,
          phone: member.emergencyPhone,
        })
        .catch(console.error)
    }
    notify(t.sosSent)
  }

  const currentMember =
    selectedMemberId === 'all' ? null : members.find((m) => m.id === selectedMemberId) || null

  const handleSelectMemberFromSidebar = (memberId: string) => {
    setSelectedMemberId(memberId)
    if (memberId === 'all') {
      if (section === 'womens' || section === 'senior') {
        setSection('overview')
      }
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
      <Sidebar>
        <SidebarHeader>
          <SidebarBrand language={prefs.language} onClick={() => setSection('overview')} />
        </SidebarHeader>

        <SidebarContent>
          {/* Household / Member Switcher */}
          <SidebarGroup label={householdName}>
            <SidebarMenuButton
              active={selectedMemberId === 'all'}
              icon={<Users className="h-4 w-4" strokeWidth={1.65} />}
              label={t.allFamily}
              trailing={String(members.length)}
              onClick={() => handleSelectMemberFromSidebar('all')}
            />
            {members.map((m) => (
              <SidebarMenuButton
                key={m.id}
                active={selectedMemberId === m.id}
                icon={<MemberAvatar member={m} size="xs" />}
                label={prefs.language === 'hi' ? m.nameHi : m.name}
                trailing={m.isSenior ? t.seniorCitizen : undefined}
                onClick={() => handleSelectMemberFromSidebar(m.id)}
              />
            ))}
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
            onClick={() => {
              signOut()
              setIsAuthenticated(false)
            }}
          />
        </SidebarFooter>
      </Sidebar>

      <SidebarInset className="relative z-10">
        {/* Minimal single-row floating sticky top bar */}
        <header className="sticky top-0 z-30 flex h-[64px] items-center justify-between gap-3 bg-[var(--color-background)]/75 backdrop-blur-lg px-4 sm:px-6 lg:px-8">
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
        <main className="mx-auto w-full min-w-0 max-w-[1180px] flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8 lg:py-9">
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
              onNavigate={setSection}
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
                if (ashApi.isEnabled()) {
                  ashApi.create('medicines', med).catch(console.error)
                }
                notify(`${med.name} added.`)
              }}
              onDeleteMedicine={(id) => {
                setMedicines((prev) => prev.filter((m) => m.id !== id))
                if (ashApi.isEnabled()) {
                  ashApi.remove('medicines', id).catch(console.error)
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
                if (ashApi.isEnabled()) {
                  ashApi.create('records', rec).catch(console.error)
                }
                notify(`${rec.title} saved.`)
              }}
              onDeleteRecord={(id) => {
                setRecords((prev) => prev.filter((r) => r.id !== id))
                if (ashApi.isEnabled()) {
                  ashApi.remove('records', id).catch(console.error)
                }
                notify('Record removed — analytics updated.')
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
                if (ashApi.isEnabled()) ashApi.create('doctors', doc).catch(console.error)
                notify(`${doc.name} added.`)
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
                if (ashApi.isEnabled()) ashApi.create('allergies', a).catch(console.error)
                notify(`Allergy recorded: ${a.allergen}.`)
              }}
              onAddCondition={(c) => {
                setConditions((prev) => [c, ...prev])
                if (ashApi.isEnabled()) ashApi.create('conditions', c).catch(console.error)
                notify(`Condition recorded: ${c.name}.`)
              }}
            />
          )}

          {section === 'analytics' && (
            <AnalyticsView
              t={t}
              language={prefs.language}
              members={members}
              selectedMemberId={selectedMemberId}
              medicines={medicines}
              vitalsMap={SEED_VITALS}
              records={records}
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
              onToggleRule={(id, field) => {
                setAlertRules((prev) => {
                  const next = prev.map((r) => (r.id === id ? { ...r, [field]: !r[field] } : r))
                  const updated = next.find((r) => r.id === id)
                  if (updated && ashApi.isEnabled()) {
                    ashApi.update('alerts', id, { [field]: updated[field] }).catch(console.error)
                  }
                  return next
                })
              }}
              onAddRule={(rule) => {
                setAlertRules((prev) => [rule, ...prev])
                if (ashApi.isEnabled()) ashApi.create('alerts', rule).catch(console.error)
                notify(`Alert rule added: ${rule.title}.`)
              }}
              onSimulateAlert={handleSimulateAlert}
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
                if (ashApi.isEnabled()) ashApi.create('cycles', log).catch(console.error)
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
              vitalsMap={SEED_VITALS}
              onToggleTaken={handleToggleMedicine}
              onOpenEmergency={(id) => setEmergencyMemberId(id)}
              onSwitchLargeText={() => {
                prefs.setTextSize('xl')
                notify('Text size set to Senior XL.')
              }}
            />
          )}
        </main>

        <footer className="mt-auto bg-transparent">
          <div className="mx-auto flex max-w-[1180px] flex-wrap items-center justify-between gap-2 px-4 py-5 text-[12px] text-[var(--color-text-secondary)] sm:px-6 lg:px-8">
            <span className="font-brand text-[12px] tracking-[0.06em] uppercase text-[var(--color-text)]">
              {t.brand} ({t.brandShort})
            </span>
            <span>{t.demoNotice}</span>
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
        open={openHouseholdEdit}
        onClose={() => setOpenHouseholdEdit(false)}
        title={prefs.language === 'hi' ? 'परिवार का नाम' : 'Household name'}
        subtitle={
          prefs.language === 'hi'
            ? 'यह नाम आपके पूरे परिवार के डैशबोर्ड और DynamoDB रिकॉर्ड से जुड़ता है।'
            : 'Identifies your shared household workspace in local state and DynamoDB.'
        }
      >
        <form onSubmit={handleSaveHouseholdName} className="grid gap-4">
          <Field label={prefs.language === 'hi' ? 'परिवार / घर का नाम' : 'Household name'}>
            <Input
              required
              value={householdDraft}
              onChange={(e) => setHouseholdDraft(e.target.value)}
              placeholder="e.g. Sharma Family"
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
        members={members}
        initialMemberId={activeEmergencyId}
        allergies={allergies}
        conditions={conditions}
        medicines={medicines}
        onBroadcastSos={handleBroadcastSos}
      />

      {toast && (
        <div
          role="status"
          className="panel-enter fixed bottom-5 left-1/2 z-50 -translate-x-1/2 rounded-[8px] border border-[var(--color-border)] bg-[var(--color-accent)] px-4 py-2 text-[13px] font-medium text-[var(--color-on-accent)] whitespace-nowrap"
        >
          {toast}
        </div>
      )}
    </SidebarProvider>
  )
}
