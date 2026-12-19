import { useEffect, useState } from 'react'
import {
  AlertTriangle,
  Bell,
  Check,
  HeartPulse,
  Phone,
  ShieldAlert,
  ThermometerSnowflake,
  Wind,
} from 'lucide-react'
import { Badge, Button, Field, Input, SurfaceCard } from '../ui/primitives'
import { MemberAvatar } from '../ui/MemberAvatar'
import { HYPOTHERMIA_STAGES } from '../../data/ashwiniCare'
import {
  buildPollutionAlerts,
  evaluateWeatherRisks,
  type LiveWeatherSnapshot,
} from '../../services/weather'
import { cn, formatMonthDay } from '../../lib/utils'
import type {
  Allergy,
  Condition,
  FamilyMember,
  Language,
  Medicine,
  VitalPoint,
} from '../../types/health'

interface CriticalCareViewProps {
  language: Language
  members: FamilyMember[]
  conditions: Condition[]
  allergies: Allergy[]
  medicines: Medicine[]
  vitalsMap: Record<string, VitalPoint[]>
  liveWeather: LiveWeatherSnapshot | null
  onToggleCriticalCare: (memberId: string) => void
  onAddVital: (memberId: string, point: VitalPoint) => void
  onOpenEmergency: (memberId: string) => void
  onSendAlert: (memberName: string, title: string, message: string, urgent: boolean) => void
}

const PROTOCOL_KEY = 'ash_critical_protocol_v1'

interface ProtocolItem {
  id: string
  en: string
  hi: string
  petOnly?: boolean
}

const STRICT_PROTOCOL_ITEMS: ProtocolItem[] = [
  {
    id: 'cp-spo2',
    en: 'Check SpO₂ (target ≥ 95%; < 92% is urgent) & resting breathing rate',
    hi: 'SpO₂ (लक्ष्य ≥ 95%; < 92% गंभीर) और आराम में साँस की गति जाँचें',
  },
  {
    id: 'cp-temp',
    en: 'Check body temperature (watch for fever > 100.4°F or hypothermia < 95°F)',
    hi: 'शरीर का तापमान जाँचें (बुखार > 100.4°F या ठंडक < 95°F पर ध्यान दें)',
  },
  {
    id: 'cp-meds',
    en: 'Verify scheduled controller / rescue inhaler or critical doses taken on time',
    hi: 'निर्धारित दवाइयाँ और इन्हेलर समय पर दिए जाने की पुष्टि करें',
  },
  {
    id: 'cp-room',
    en: 'Keep room draft-free & warmly insulated (avoid closed-room smoke/heaters)',
    hi: 'कमरा हवा के झोंकों से सुरक्षित और गर्म रखें (बंद कमरे में धुआँ/सिगड़ी न रखें)',
  },
  {
    id: 'cp-hydrate',
    en: 'Ensure small sips of lukewarm fluid every 2 hours (unless doctor restricts fluids)',
    hi: 'हर 2 घंटे में गुनगुना तरल दें (यदि डॉक्टर ने तरल सीमित न किया हो)',
  },
  {
    id: 'cp-pet-warm',
    en: 'Pet: elevated insulated bedding, dry paws, NO uninsulated heating pads or hairdryers',
    hi: 'पालतू: ऊँचा गर्म बिस्तर, सूखे पंजे, सीधे गर्म पैड या हेयरड्रायर से बचें',
    petOnly: true,
  },
]

function isRespiratoryOrHighRisk(
  member: FamilyMember,
  conditions: Condition[],
  hi: boolean
): { flag: boolean; reasons: string[] } {
  const reasons: string[] = []
  if (member.criticalCare) {
    reasons.push(hi ? 'क्रिटिकल केयर चिह्नित' : 'Marked Critical Care')
  }
  const mConds = conditions.filter((c) => c.memberId === member.id && c.status !== 'Resolved')
  if (
    mConds.some((c) =>
      /asthma|copd|lung|bronch|pneumon|respirat|breath|trachea|sleep apnea/i.test(c.name)
    )
  ) {
    reasons.push(hi ? 'श्वसन रोग' : 'Respiratory condition')
  }
  if (mConds.some((c) => /heart|cardiac|chf|stroke|kidney|dialysis|cancer/i.test(c.name))) {
    reasons.push(hi ? 'गंभीर दीर्घकालिक रोग' : 'Major chronic condition')
  }
  if (member.isSenior || member.age >= 65) {
    reasons.push(hi ? 'बुज़ुर्ग शीत/श्वसन जोखिम' : 'Senior cold/respiratory risk')
  }
  if (member.relation === 'pet' && mConds.length > 0) {
    reasons.push(hi ? 'सक्रिय रोग वाला पालतू' : 'Pet with active condition')
  }
  return { flag: reasons.length > 0, reasons }
}

function loadCheckedMap(): Record<string, string[]> {
  try {
    const raw = localStorage.getItem(PROTOCOL_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      if (parsed && parsed.date === new Date().toISOString().slice(0, 10)) {
        return parsed.map || {}
      }
    }
  } catch {
    // ignore
  }
  return {}
}

export function CriticalCareView({
  language,
  members,
  conditions,
  allergies,
  medicines,
  vitalsMap,
  liveWeather,
  onToggleCriticalCare,
  onAddVital,
  onOpenEmergency,
  onSendAlert,
}: CriticalCareViewProps) {
  const hi = language === 'hi'
  const [checkedMap, setCheckedMap] = useState<Record<string, string[]>>(() => loadCheckedMap())
  const [activeId, setActiveId] = useState<string>(members[0]?.id || '')
  const [spo2Input, setSpo2Input] = useState('')
  const [bpSys, setBpSys] = useState('')
  const [bpDia, setBpDia] = useState('')
  const [pulse, setPulse] = useState('')
  const [tempF, setTempF] = useState('')

  useEffect(() => {
    try {
      localStorage.setItem(
        PROTOCOL_KEY,
        JSON.stringify({ date: new Date().toISOString().slice(0, 10), map: checkedMap })
      )
    } catch {
      // ignore
    }
  }, [checkedMap])

  const weatherRisk = evaluateWeatherRisks(liveWeather, 120)
  const pollutantAlerts = buildPollutionAlerts(liveWeather)
  const criticalMembers = members.filter((m) => isRespiratoryOrHighRisk(m, conditions, hi).flag)
  const focusMember =
    members.find((m) => m.id === activeId) || criticalMembers[0] || members[0] || null

  const toggleCheck = (memberId: string, itemId: string) => {
    setCheckedMap((prev) => {
      const curr = prev[memberId] || []
      const next = curr.includes(itemId) ? curr.filter((x) => x !== itemId) : [...curr, itemId]
      return { ...prev, [memberId]: next }
    })
  }

  const handleLogVitals = (e: React.FormEvent) => {
    e.preventDefault()
    if (!focusMember) return
    const sysNum = bpSys ? Number(bpSys) : undefined
    const diaNum = bpDia ? Number(bpDia) : undefined
    const hrNum = pulse ? Number(pulse) : undefined
    const spo2Num = spo2Input ? Number(spo2Input) : undefined
    const tempNum = tempF ? Number(tempF) : undefined

    if (!sysNum && !diaNum && !hrNum && !spo2Num && !tempNum) return

    onAddVital(focusMember.id, {
      date: formatMonthDay(new Date().toISOString().slice(0, 10), language),
      ...(sysNum ? { systolic: sysNum } : {}),
      ...(diaNum ? { diastolic: diaNum } : {}),
      ...(hrNum ? { heartRate: hrNum } : {}),
      ...(spo2Num ? { spo2: spo2Num } : {}),
      ...(tempNum ? { temperatureF: tempNum } : {}),
    })

    const urgentFlags: string[] = []
    if (spo2Num !== undefined && spo2Num < 92) {
      urgentFlags.push(hi ? `कम SpO₂ ${spo2Num}%` : `Low SpO₂ ${spo2Num}%`)
    }
    if (tempNum !== undefined && tempNum < 95) {
      urgentFlags.push(hi ? `हाइपोथर्मिया जोखिम ${tempNum}°F` : `Hypothermia risk ${tempNum}°F`)
    }
    if (tempNum !== undefined && tempNum >= 102) {
      urgentFlags.push(hi ? `तेज़ बुखार ${tempNum}°F` : `High fever ${tempNum}°F`)
    }
    if (sysNum !== undefined && sysNum >= 180) {
      urgentFlags.push(hi ? `अत्यधिक BP ${sysNum}/${diaNum ?? '—'}` : `Severe BP ${sysNum}/${diaNum ?? '—'}`)
    }

    if (urgentFlags.length > 0) {
      onSendAlert(
        focusMember.name,
        hi ? `गंभीर वाइटल्स: ${focusMember.nameHi}` : `CRITICAL VITALS: ${focusMember.name}`,
        hi
          ? `${urgentFlags.join(', ')} दर्ज। तुरंत डॉक्टर से परामर्श लें।`
          : `${urgentFlags.join(', ')} logged. Seek immediate medical evaluation.`,
        true
      )
    }

    setSpo2Input('')
    setBpSys('')
    setBpDia('')
    setPulse('')
    setTempF('')
  }

  const protocolForFocus = focusMember
    ? STRICT_PROTOCOL_ITEMS.filter((item) => !item.petOnly || focusMember.relation === 'pet')
    : []
  const checkedForFocus = focusMember ? checkedMap[focusMember.id] || [] : []
  const focusMeds = focusMember ? medicines.filter((m) => m.memberId === focusMember.id && m.active) : []
  const focusAllergies = focusMember ? allergies.filter((a) => a.memberId === focusMember.id) : []
  const focusRisk = focusMember ? isRespiratoryOrHighRisk(focusMember, conditions, hi) : null
  const latestVital = focusMember ? (vitalsMap[focusMember.id] || []).slice(-1)[0] : undefined

  return (
    <div className="panel-enter grid min-w-0 gap-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--color-border)] pb-6">
        <div>
          <div className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-[var(--color-urgent-soft)] px-3 py-1 text-[12px] font-medium text-[var(--color-urgent)]">
            <HeartPulse className="h-3.5 w-3.5" />
            {hi ? 'सख्त निगरानी मोड' : 'Strict Monitoring Mode'}
          </div>
          <h1 className="font-editorial text-[36px] leading-[40px] text-[var(--color-text)] sm:text-[42px] sm:leading-[46.2px]">
            {hi ? 'क्रिटिकल केयर' : 'Critical Care'}
          </h1>
          <p className="mt-2 max-w-[65ch] text-[14px] text-[var(--color-muted-text)]">
            {hi
              ? 'श्वसन रोग, हृदय रोग, बुज़ुर्ग और संवेदनशील पालतू जानवरों के लिए सख्त देखभाल प्रोटोकॉल और लाइव प्रदूषण/मौसम अलर्ट।'
              : 'Dedicated strict care protocol for respiratory, chronic, elderly, and fragile pet members — linked with live weather & CPCB pollution alerts.'}
          </p>
        </div>

        {focusMember && (
          <div className="flex flex-wrap gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={() =>
                onSendAlert(
                  focusMember.name,
                  hi
                    ? `क्रिटिकल केयर जाँच: ${focusMember.nameHi}`
                    : `Critical care check-in: ${focusMember.name}`,
                  hi
                    ? `${focusMember.nameHi} के लिए दैनिक प्रोटोकॉल (${checkedForFocus.length}/${protocolForFocus.length} पूर्ण)।`
                    : `Daily strict protocol reminder for ${focusMember.name} (${checkedForFocus.length}/${protocolForFocus.length} checks done).`,
                  weatherRisk.severity === 'critical'
                )
              }
            >
              <Bell className="h-3.5 w-3.5" />
              {hi ? 'चेतावनी भेजें' : 'Send care alert'}
            </Button>
            <Button variant="urgent" size="sm" onClick={() => onOpenEmergency(focusMember.id)}>
              <AlertTriangle className="h-3.5 w-3.5" />
              {hi ? 'इमरजेंसी SOS' : 'Emergency SOS'}
            </Button>
          </div>
        )}
      </div>

      {/* Live Weather + CPCB Pollution Cross-Alert Banner */}
      {liveWeather && (weatherRisk.coldFlag || weatherRisk.poorAqiFlag || pollutantAlerts.length > 0) && (
        <div
          className={cn(
            'grid gap-3 rounded-[18px] border px-5 py-4',
            weatherRisk.severity === 'critical' || pollutantAlerts.some((a) => a.severity === 'urgent')
              ? 'border-[var(--color-urgent)] bg-[var(--color-urgent-soft)] text-[var(--color-urgent)]'
              : 'border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text)]'
          )}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              {weatherRisk.coldFlag ? (
                <ThermometerSnowflake className="mt-0.5 h-5 w-5 shrink-0" />
              ) : (
                <Wind className="mt-0.5 h-5 w-5 shrink-0" />
              )}
              <div className="text-[13.5px]">
                <strong>
                  {liveWeather.city}: {liveWeather.temperatureC}°C
                  {liveWeather.usAqi !== undefined ? ` · AQI ${liveWeather.usAqi}` : ''}
                </strong>{' '}
                — {hi ? weatherRisk.headlineHi : weatherRisk.headlineEn}
                {liveWeather.cpcbStation && (
                  <div className="mt-0.5 text-[12px] opacity-85">
                    {hi ? 'CPCB स्टेशन:' : 'CPCB station:'} {liveWeather.cpcbStation}
                  </div>
                )}
              </div>
            </div>
            {focusMember && (
              <Button
                variant="secondary"
                size="sm"
                onClick={() =>
                  onSendAlert(
                    focusMember.name,
                    hi
                      ? `मौसम व प्रदूषण अलर्ट: ${focusMember.nameHi}`
                      : `Weather & Pollution Alert: ${focusMember.name}`,
                    `${liveWeather.city}: ${liveWeather.temperatureC}°C${
                      liveWeather.usAqi !== undefined ? `, AQI ${liveWeather.usAqi}` : ''
                    }. ${hi ? weatherRisk.headlineHi : weatherRisk.headlineEn}`,
                    weatherRisk.severity === 'critical'
                  )
                }
              >
                {hi ? 'मौसम अलर्ट भेजें' : 'Send weather alert'}
              </Button>
            )}
          </div>

          {pollutantAlerts.length > 0 && (
            <div className="grid gap-2 border-t border-current/15 pt-3 sm:grid-cols-2">
              {pollutantAlerts.slice(0, 4).map((pa) => (
                <div key={pa.id} className="text-[12.5px] leading-[18px]">
                  <strong>
                    {pa.pollutant} ({pa.value}): {hi ? pa.titleHi : pa.titleEn}
                  </strong>{' '}
                  — {hi ? pa.adviceHi : pa.adviceEn}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Family Critical Care Flag Selector */}
      <SurfaceCard className="p-5 sm:p-6">
        <div className="mb-3">
          <h2 className="font-editorial text-[22px] leading-[28px] text-[var(--color-text)]">
            {hi ? 'सदस्य चुनें / क्रिटिकल केयर चिह्नित करें' : 'Select & flag critical care members'}
          </h2>
          <p className="text-[12px] text-[var(--color-muted-text)]">
            {hi
              ? 'श्वसन रोग, बुज़ुर्ग (65+) और दीर्घकालिक रोग अपने-आप चिह्नित होते हैं। किसी भी सदस्य पर सख्त निगरानी चालू करें।'
              : 'Respiratory, senior (65+), and chronic conditions are highlighted automatically. Toggle any member to enforce strict monitoring.'}
          </p>
        </div>

        {members.length === 0 ? (
          <p className="rounded-[12px] bg-[var(--color-control-bg)] px-4 py-4 text-[13.5px] text-[var(--color-muted-text)]">
            {hi
              ? 'क्रिटिकल केयर सेट करने के लिए पहले परिवार के सदस्य जोड़ें।'
              : 'Add family members first to configure Critical Care monitoring.'}
          </p>
        ) : (
          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {members.map((m) => {
              const risk = isRespiratoryOrHighRisk(m, conditions, hi)
              const selected = focusMember?.id === m.id
              return (
                <div
                  key={m.id}
                  onClick={() => setActiveId(m.id)}
                  className={cn(
                    'flex cursor-pointer items-center justify-between gap-3 rounded-[16px] border p-3.5 transition-colors',
                    selected
                      ? 'border-[var(--color-text)] bg-[var(--color-surface-solid)]'
                      : 'border-[var(--color-border)] bg-[var(--color-control-bg)] hover:bg-[var(--color-control-hover)]'
                  )}
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <MemberAvatar member={m} size="sm" />
                    <div className="min-w-0">
                      <div className="truncate text-[14px] font-medium text-[var(--color-text)]">
                        {hi ? m.nameHi : m.name}
                      </div>
                      <div className="truncate text-[11.5px] text-[var(--color-muted-text)]">
                        {m.age} {hi ? 'वर्ष' : 'yrs'} ·{' '}
                        {risk.flag ? risk.reasons[0] : hi ? 'सामान्य देखभाल' : 'Standard care'}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation()
                      onToggleCriticalCare(m.id)
                    }}
                    className={cn(
                      'shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold cursor-pointer transition-colors',
                      m.criticalCare
                        ? 'bg-[var(--color-urgent)] text-white'
                        : 'bg-[var(--color-background)] text-[var(--color-muted-text)] hover:text-[var(--color-text)]'
                    )}
                  >
                    {m.criticalCare ? (hi ? 'क्रिटिकल चालू' : 'Critical ON') : hi ? 'चिह्नित करें' : 'Flag'}
                  </button>
                </div>
              )
            })}
          </div>
        )}
      </SurfaceCard>

      {focusMember && (
        <div className="grid min-w-0 gap-6 lg:grid-cols-2">
          {/* Strict Care Protocol Checklist */}
          <SurfaceCard className="p-5 sm:p-6">
            <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
              <div>
                <h2 className="font-editorial text-[22px] leading-[28px] text-[var(--color-text)]">
                  {hi ? focusMember.nameHi : focusMember.name} ·{' '}
                  {hi ? 'सख्त प्रोटोकॉल' : 'Strict protocol'}
                </h2>
                <p className="text-[12px] text-[var(--color-muted-text)]">
                  {checkedForFocus.length} / {protocolForFocus.length}{' '}
                  {hi ? 'आज पूर्ण' : 'completed today'} ·{' '}
                  {focusRisk?.reasons.join(' · ') || (hi ? 'निवारक निगरानी' : 'Preventive watch')}
                </p>
              </div>
              {focusMember.emergencyPhone && (
                <a
                  href={`tel:${focusMember.emergencyPhone}`}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[var(--color-urgent-soft)] px-3 py-1 text-[12px] font-medium text-[var(--color-urgent)]"
                >
                  <Phone className="h-3.5 w-3.5" />
                  {focusMember.emergencyPhone}
                </a>
              )}
            </div>

            {focusAllergies.length > 0 && (
              <div className="mb-3 flex flex-wrap items-center gap-1.5">
                <Badge tone="urgent">
                  <ShieldAlert className="h-3 w-3" />
                  {hi ? 'एलर्जी:' : 'Allergies:'} {focusAllergies.map((a) => a.allergen).join(', ')}
                </Badge>
              </div>
            )}

            <div className="grid gap-2">
              {protocolForFocus.map((item) => {
                const done = checkedForFocus.includes(item.id)
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => toggleCheck(focusMember.id, item.id)}
                    className="flex items-start gap-3 rounded-[14px] bg-[var(--color-control-bg)] px-3.5 py-2.5 text-left cursor-pointer"
                  >
                    <span
                      className={cn(
                        'mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-[6px] border transition-colors',
                        done
                          ? 'border-[var(--color-accent)] bg-[var(--color-accent)] text-[var(--color-on-accent)]'
                          : 'border-[var(--color-border-strong)] bg-transparent'
                      )}
                    >
                      {done && <Check className="h-3.5 w-3.5" strokeWidth={2.5} />}
                    </span>
                    <span
                      className={cn(
                        'text-[13.5px] leading-[19px]',
                        done ? 'line-through text-[var(--color-muted-text)]' : 'text-[var(--color-text)]'
                      )}
                    >
                      {hi ? item.hi : item.en}
                    </span>
                  </button>
                )
              })}
            </div>

            {focusMeds.length > 0 && (
              <div className="mt-4 border-t border-[var(--color-border)] pt-3">
                <p className="mb-1.5 text-[12px] font-medium text-[var(--color-muted-text)]">
                  {hi
                    ? `सक्रिय दवाइयाँ (${focusMeds.length}):`
                    : `Active medicines to confirm (${focusMeds.length}):`}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {focusMeds.map((med) => (
                    <Badge key={med.id} tone={med.takenToday ? 'olive' : 'neutral'}>
                      {med.name} {med.takenToday ? '✓' : hi ? '(बाकी)' : '(due)'}
                    </Badge>
                  ))}
                </div>
              </div>
            )}
          </SurfaceCard>

          {/* Critical Vitals Entry with Auto-Alert */}
          <SurfaceCard className="p-5 sm:p-6">
            <h2 className="font-editorial text-[22px] leading-[28px] text-[var(--color-text)]">
              {hi ? 'त्वरित क्रिटिकल वाइटल जाँच' : 'Rapid critical vitals check'}
            </h2>
            <p className="mt-1 text-[12px] text-[var(--color-muted-text)]">
              {hi
                ? 'यदि SpO₂ < 92%, तापमान < 95°F / ≥ 102°F या सिस्टोलिक BP ≥ 180 हो तो तुरंत गंभीर अलर्ट भेजा जाएगा।'
                : 'Auto-triggers an urgent alert if SpO₂ < 92%, temp < 95°F / ≥ 102°F, or systolic BP ≥ 180.'}
              {latestVital?.systolic
                ? hi
                  ? ` पिछला BP: ${latestVital.systolic}/${latestVital.diastolic ?? '—'}`
                  : ` Last BP: ${latestVital.systolic}/${latestVital.diastolic ?? '—'}`
                : ''}
            </p>

            <form onSubmit={handleLogVitals} className="mt-4 grid gap-3">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                <Field label="SpO₂ (%)">
                  <Input
                    type="number"
                    min={50}
                    max={100}
                    placeholder="98"
                    value={spo2Input}
                    onChange={(e) => setSpo2Input(e.target.value)}
                  />
                </Field>
                <Field label={hi ? 'तापमान (°F)' : 'Temp (°F)'}>
                  <Input
                    type="number"
                    step="0.1"
                    placeholder="98.6"
                    value={tempF}
                    onChange={(e) => setTempF(e.target.value)}
                  />
                </Field>
                <Field label={hi ? 'नाड़ी (bpm)' : 'Pulse (bpm)'}>
                  <Input
                    type="number"
                    placeholder="76"
                    value={pulse}
                    onChange={(e) => setPulse(e.target.value)}
                  />
                </Field>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Field label={hi ? 'सिस्टोलिक BP' : 'Systolic BP'}>
                  <Input
                    type="number"
                    placeholder="120"
                    value={bpSys}
                    onChange={(e) => setBpSys(e.target.value)}
                  />
                </Field>
                <Field label={hi ? 'डायस्टोलिक BP' : 'Diastolic BP'}>
                  <Input
                    type="number"
                    placeholder="80"
                    value={bpDia}
                    onChange={(e) => setBpDia(e.target.value)}
                  />
                </Field>
              </div>
              <Button variant="primary" type="submit" className="mt-1">
                {hi ? 'दर्ज करें व सीमा जाँचें' : 'Log & check thresholds'}
              </Button>
            </form>
          </SurfaceCard>
        </div>
      )}

      {/* Hypothermia & Cold Emergency Stages (Elderly + Pets) */}
      <div className="grid min-w-0 gap-4 lg:grid-cols-2">
        <SurfaceCard className="p-5 sm:p-6">
          <h2 className="font-editorial text-[20px] leading-[26px] text-[var(--color-text)]">
            {hi ? 'बुज़ुर्ग व मानव हाइपोथर्मिया चेतावनी' : 'Elderly & human hypothermia signs'}
          </h2>
          <div className="mt-3 grid gap-2.5">
            {HYPOTHERMIA_STAGES.human.map((s) => (
              <div key={s.stage} className="rounded-[14px] bg-[var(--color-control-bg)] p-3.5 text-[13px]">
                <div className="font-semibold text-[var(--color-text)]">
                  {hi ? s.stageHi : s.stage}
                </div>
                <p className="mt-1 text-[var(--color-muted-text)]">
                  {hi ? s.signsHi : s.signs}
                </p>
                <p className="mt-1 font-medium text-[var(--color-text)]">
                  {hi ? s.actionHi : s.action}
                </p>
              </div>
            ))}
          </div>
        </SurfaceCard>

        <SurfaceCard className="p-5 sm:p-6">
          <h2 className="font-editorial text-[20px] leading-[26px] text-[var(--color-text)]">
            {hi ? 'पालतू जानवर हाइपोथर्मिया व श्वसन सुरक्षा' : 'Senior pet hypothermia & breathing watch'}
          </h2>
          <div className="mt-3 grid gap-2.5">
            {HYPOTHERMIA_STAGES.pet.map((s) => (
              <div key={s.stage} className="rounded-[14px] bg-[var(--color-control-bg)] p-3.5 text-[13px]">
                <div className="font-semibold text-[var(--color-text)]">
                  {hi ? s.stageHi : s.stage}
                </div>
                <p className="mt-1 text-[var(--color-muted-text)]">
                  {hi ? s.signsHi : s.signs}
                </p>
                <p className="mt-1 font-medium text-[var(--color-text)]">
                  {hi ? s.actionHi : s.action}
                </p>
              </div>
            ))}
          </div>
        </SurfaceCard>
      </div>
    </div>
  )
}
