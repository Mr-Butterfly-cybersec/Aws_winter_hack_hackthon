import { useEffect, useState } from 'react'
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  XAxis,
  YAxis,
} from 'recharts'
import { Plus } from 'lucide-react'
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from '../ui/chart'
import { Button, Field, Input, Modal, Select, SurfaceCard } from '../ui/primitives'
import { SEED_BIOMARKER_TREND } from '../../data/seedData'
import { formatMonthDay } from '../../lib/utils'
import type { FamilyMember, Language, MedicalRecord, Medicine, VitalPoint } from '../../types/health'

interface AnalyticsViewProps {
  t: Record<string, string>
  language: Language
  awsMode?: boolean
  members: FamilyMember[]
  selectedMemberId: string
  onSelectMember?: (id: string) => void
  medicines: Medicine[]
  vitalsMap: Record<string, VitalPoint[]>
  records: MedicalRecord[]
  onAddVital?: (memberId: string, point: VitalPoint) => void
}

export function AnalyticsView({
  t,
  language,
  awsMode = false,
  members,
  selectedMemberId,
  onSelectMember,
  medicines,
  vitalsMap,
  records,
  onAddVital,
}: AnalyticsViewProps) {
  const defaultMember =
    selectedMemberId === 'all'
      ? members.find((m) => m.isSenior) || members[0]
      : members.find((m) => m.id === selectedMemberId) || members[0]

  const [focusMemberId, setFocusMemberId] = useState(defaultMember?.id || '')
  const [openAddVital, setOpenAddVital] = useState(false)
  const [vitalMemberId, setVitalMemberId] = useState(defaultMember?.id || '')
  const [vitalDate, setVitalDate] = useState(new Date().toISOString().slice(0, 10))
  const [systolic, setSystolic] = useState('')
  const [diastolic, setDiastolic] = useState('')
  const [sugar, setSugar] = useState('')
  const [heartRate, setHeartRate] = useState('')
  const [weight, setWeight] = useState('')

  useEffect(() => {
    if (selectedMemberId !== 'all' && members.some((m) => m.id === selectedMemberId)) {
      setFocusMemberId(selectedMemberId)
    } else if (!members.some((m) => m.id === focusMemberId) && members[0]) {
      setFocusMemberId(members[0].id)
    }
  }, [selectedMemberId, members])

  const targetMember =
    members.find((m) => m.id === focusMemberId) || defaultMember || members[0]
  const isPet = targetMember?.relation === 'pet'

  const rawVitals = targetMember ? vitalsMap[targetMember.id] || [] : []
  const targetMeds = medicines.filter((m) => m.memberId === targetMember?.id && m.active)
  const liveTodayAdherence =
    targetMeds.length > 0
      ? Math.round((targetMeds.filter((m) => m.takenToday).length / targetMeds.length) * 100)
      : 0

  const hasVitalReadings = isPet
    ? rawVitals.some((p) => p.weight !== undefined)
    : rawVitals.some(
        (p) =>
          p.systolic !== undefined ||
          p.diastolic !== undefined ||
          p.sugar !== undefined ||
          p.heartRate !== undefined
      )

  const vitalsData =
    rawVitals.length > 0
      ? rawVitals.map((pt, idx) =>
          idx === rawVitals.length - 1
            ? {
                ...pt,
                date: !awsMode ? (language === 'hi' ? 'आज' : 'Today') : pt.date,
                adherence: liveTodayAdherence,
              }
            : pt
        )
      : [{ date: language === 'hi' ? 'आज' : 'Today', adherence: liveTodayAdherence }]

  // Adherence series always includes Today's live medication percentage
  const adherenceData =
    rawVitals.some((p) => p.adherence !== undefined)
      ? vitalsData
      : [{ date: language === 'hi' ? 'आज' : 'Today', adherence: liveTodayAdherence }]

  // Dynamically discover all lab markers logged across the member's records
  const memberRecordsWithMarkers = records
    .filter(
      (r) =>
        (!targetMember || r.memberId === targetMember.id) &&
        Array.isArray(r.markers) &&
        r.markers.length > 0
    )
    .sort((a, b) => a.date.localeCompare(b.date))

  const markerMeta = new Map<string, { key: string; label: string; unit: string }>()
  for (const r of memberRecordsWithMarkers) {
    for (const mk of r.markers || []) {
      const cleanName = mk.name.trim()
      if (!cleanName || !Number.isFinite(Number(mk.value))) continue
      const key = cleanName.toLowerCase().replace(/[^a-z0-9]+/g, '_')
      if (!markerMeta.has(key)) {
        markerMeta.set(key, { key, label: cleanName, unit: mk.unit || '' })
      }
    }
  }
  const availableMarkers = Array.from(markerMeta.values())
  const [selectedMarkerKeys, setSelectedMarkerKeys] = useState<string[]>([])

  // Clear marker selection when switching to another family member
  useEffect(() => {
    setSelectedMarkerKeys([])
  }, [targetMember?.id])

  // Default to first 2 discovered markers (preferring LDL & Vitamin D if present)
  const activeMarkerKeys = (() => {
    const valid = selectedMarkerKeys.filter((k) => markerMeta.has(k))
    if (valid.length > 0) return valid.slice(0, 3)
    const preferred = ['ldl', 'vitamin_d'].filter((k) => markerMeta.has(k))
    if (preferred.length > 0) return preferred
    return availableMarkers.slice(0, 2).map((m) => m.key)
  })()

  const toggleMarkerKey = (key: string) => {
    setSelectedMarkerKeys((prev) => {
      const current = prev.filter((k) => markerMeta.has(k))
      const base = current.length > 0 ? current : activeMarkerKeys
      if (base.includes(key)) {
        return base.length === 1 ? base : base.filter((k) => k !== key)
      }
      return [...base.slice(-2), key]
    })
  }

  // Merge same-date records into single X-axis entries
  const biomarkerByDate = new Map<string, Record<string, string | number>>()
  for (const r of memberRecordsWithMarkers) {
    const dateKey = r.date
    const row = biomarkerByDate.get(dateKey) || { month: formatMonthDay(r.date, language) }
    for (const mk of r.markers || []) {
      const key = mk.name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_')
      if (markerMeta.has(key) && Number.isFinite(Number(mk.value))) {
        row[key] = Number(mk.value)
      }
    }
    biomarkerByDate.set(dateKey, row)
  }
  const realBiomarkers = Array.from(biomarkerByDate.values())

  const useRealBiomarkers = awsMode || realBiomarkers.length > 0
  const biomarkerSeries = useRealBiomarkers ? realBiomarkers : SEED_BIOMARKER_TREND

  const vitalsConfig: ChartConfig = {
    systolic: { label: t.systolic, color: 'var(--chart-1)', unit: 'mmHg' },
    diastolic: { label: t.diastolic, color: 'var(--chart-2)', unit: 'mmHg' },
    sugar: { label: t.bloodSugar, color: 'var(--chart-4)', unit: 'mg/dL' },
  }

  const adherenceConfig: ChartConfig = {
    adherence: { label: t.adherenceChart, color: 'var(--chart-2)', unit: '%' },
  }

  const hasExtraVitals =
    !isPet &&
    rawVitals.some(
      (p) =>
        p.weight !== undefined ||
        p.spo2 !== undefined ||
        p.temperatureF !== undefined
    )

  const useDualBiomarkerAxis = (() => {
    const keys = useRealBiomarkers ? activeMarkerKeys : ['ldl', 'vitaminD']
    if (keys.length < 2 || biomarkerSeries.length === 0) return false
    const maxOf = (k: string) => {
      let mx = 0
      for (const row of biomarkerSeries) {
        const v = Number((row as Record<string, unknown>)[k])
        if (Number.isFinite(v) && v > mx) mx = v
      }
      return mx
    }
    const first = maxOf(keys[0])
    const rest = Math.max(...keys.slice(1).map(maxOf))
    if (first <= 0 || rest <= 0) return false
    return Math.max(first / rest, rest / first) >= 3
  })()

  const extraVitalsConfig: ChartConfig = {
    weight: { label: t.weight, color: 'var(--chart-1)', unit: 'kg' },
    spo2: { label: 'SpO₂', color: 'var(--chart-2)', unit: '%' },
    temperatureF: { label: language === 'hi' ? 'तापमान' : 'Temp', color: 'var(--chart-4)', unit: '°F' },
  }

  const chartPalette = ['var(--chart-1)', 'var(--chart-2)', 'var(--chart-4)']
  const biomarkerConfig: ChartConfig = useRealBiomarkers
    ? Object.fromEntries(
        activeMarkerKeys.map((key, idx) => {
          const meta = markerMeta.get(key)!
          return [
            key,
            {
              label: meta.label,
              color: chartPalette[idx % chartPalette.length],
              unit: meta.unit || undefined,
            },
          ]
        })
      )
    : {
        ldl: { label: 'LDL', color: 'var(--chart-1)', unit: 'mg/dL' },
        vitaminD: { label: 'Vitamin D', color: 'var(--chart-2)', unit: 'ng/mL' },
      }

  const recordsByMember = members.map((m) => ({
    name: (language === 'hi' ? m.nameHi : m.name).split(' ')[0],
    count: records.filter((r) => r.memberId === m.id).length,
  }))

  const recordsConfig: ChartConfig = {
    count: { label: t.navRecords, color: 'var(--chart-1)' },
  }

  const handleChooseMember = (id: string) => {
    setFocusMemberId(id)
    onSelectMember?.(id)
  }

  const handleSaveVital = (e: React.FormEvent) => {
    e.preventDefault()
    if (!targetMember && !vitalMemberId) return
    const destMember = vitalMemberId || targetMember.id
    const hasAny = systolic || diastolic || sugar || heartRate || weight
    if (!hasAny) return

    const point: VitalPoint = {
      date: formatMonthDay(vitalDate, language),
      ...(systolic ? { systolic: Number(systolic) } : {}),
      ...(diastolic ? { diastolic: Number(diastolic) } : {}),
      ...(sugar ? { sugar: Number(sugar) } : {}),
      ...(heartRate ? { heartRate: Number(heartRate) } : {}),
      ...(weight ? { weight: Number(weight) } : {}),
      adherence: liveTodayAdherence,
    }
    onAddVital?.(destMember, point)
    setFocusMemberId(destMember)
    setSystolic('')
    setDiastolic('')
    setSugar('')
    setHeartRate('')
    setWeight('')
    setOpenAddVital(false)
  }

  return (
    <div className="panel-enter grid min-w-0 gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--color-border)] pb-6">
        <div>
          <h1 className="font-editorial text-[36px] leading-[40px] text-[var(--color-text)] sm:text-[42px] sm:leading-[46.2px]">
            {t.analyticsTitle}
          </h1>
          <p className="mt-2 max-w-[65ch] text-[14px] text-[var(--color-muted-text)]">
            {t.analyticsSubtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onAddVital && members.length > 0 && (
            <Button
              variant="primary"
              size="sm"
              onClick={() => {
                setVitalMemberId(targetMember?.id || members[0].id)
                setOpenAddVital(true)
              }}
            >
              <Plus className="h-4 w-4" />
              {language === 'hi' ? 'वाइटल जोड़ें' : 'Log reading'}
            </Button>
          )}
        </div>
      </div>

      {/* Always-visible family member switcher pills */}
      {members.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          {members.map((m) => {
            const active = targetMember?.id === m.id
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => handleChooseMember(m.id)}
                className={`rounded-full px-4 py-1.5 text-[13px] font-medium cursor-pointer transition-all ${
                  active
                    ? 'bg-[var(--color-accent)] text-[var(--color-on-accent)] shadow-[var(--shadow-control)]'
                    : 'bg-[var(--color-control-bg)] text-[var(--color-muted-text)] hover:bg-[var(--color-control-hover)] hover:text-[var(--color-text)]'
                }`}
              >
                {language === 'hi' ? m.nameHi : m.name}
              </button>
            )
          })}
        </div>
      )}

      {/* Primary Charts Row */}
      <div className="grid min-w-0 gap-6 lg:grid-cols-2">
        <SurfaceCard className="p-5 sm:p-6">
          <div className="mb-4 flex items-baseline justify-between gap-2">
            <div>
              <h2 className="font-editorial text-[22px] leading-[28px] text-[var(--color-text)]">
                {isPet ? t.weight : t.vitalsChart}
              </h2>
              <p className="text-[12px] text-[var(--color-muted-text)]">
                {targetMember ? (language === 'hi' ? targetMember.nameHi : targetMember.name) : ''} ·{' '}
                {isPet ? t.petWeightSubtitle : awsMode ? 'Logged readings' : t.vitalsSubtitle}
              </p>
            </div>
          </div>

          {!hasVitalReadings ? (
            <div className="flex h-[260px] flex-col items-center justify-center gap-3 rounded-[16px] bg-[var(--color-control-bg)] p-6 text-center">
              <p className="text-[14px] text-[var(--color-muted-text)]">
                {language === 'hi'
                  ? 'अभी कोई BP या शुगर रीडिंग दर्ज नहीं है।'
                  : `No readings logged for ${targetMember?.name || 'this member'} yet.`}
              </p>
              {onAddVital && targetMember && (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setVitalMemberId(targetMember.id)
                    setOpenAddVital(true)
                  }}
                >
                  <Plus className="h-3.5 w-3.5" />
                  {language === 'hi' ? 'पहली रीडिंग जोड़ें' : 'Log first reading'}
                </Button>
              )}
            </div>
          ) : isPet ? (
            <ChartContainer
              config={{ weight: { label: t.weight, color: 'var(--chart-2)', unit: 'kg' } }}
              className="h-[260px] w-full"
            >
              <AreaChart data={vitalsData} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid vertical={false} strokeDasharray="3 3" />
                <XAxis dataKey="date" tickLine={false} axisLine={false} tickMargin={8} />
                <YAxis width={38} tickLine={false} axisLine={false} domain={['dataMin - 1', 'dataMax + 1']} />
                <ChartTooltip content={<ChartTooltipContent />} />
                <Area
                  type="monotone"
                  dataKey="weight"
                  stroke="var(--chart-2)"
                  fill="var(--color-olive-soft)"
                  strokeWidth={2}
                />
              </AreaChart>
            </ChartContainer>
          ) : (
            <ChartContainer config={vitalsConfig} className="h-[260px] w-full">
              <LineChart data={vitalsData} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid vertical={false} strokeDasharray="3 3" />
                <XAxis dataKey="date" tickLine={false} axisLine={false} tickMargin={8} interval="preserveStartEnd" />
                <YAxis width={36} tickLine={false} axisLine={false} />
                <ChartTooltip content={<ChartTooltipContent indicator="line" />} />
                <ChartLegend content={<ChartLegendContent />} />
                <Line type="monotone" dataKey="systolic" stroke="var(--chart-1)" strokeWidth={2.2} dot={{ r: 4 }} activeDot={{ r: 6 }} connectNulls />
                <Line type="monotone" dataKey="diastolic" stroke="var(--chart-2)" strokeWidth={2.2} dot={{ r: 4 }} activeDot={{ r: 6 }} connectNulls />
                <Line
                  type="monotone"
                  dataKey="sugar"
                  stroke="var(--chart-4)"
                  strokeWidth={2.2}
                  strokeDasharray="4 3"
                  dot={{ r: 4 }}
                  activeDot={{ r: 6 }}
                  connectNulls
                />
              </LineChart>
            </ChartContainer>
          )}
        </SurfaceCard>

        <SurfaceCard className="p-5 sm:p-6">
          <div className="mb-4">
            <h2 className="font-editorial text-[22px] leading-[28px] text-[var(--color-text)]">
              {t.adherenceChart}
            </h2>
            <p className="text-[12px] text-[var(--color-muted-text)]">
              {targetMember ? (language === 'hi' ? targetMember.nameHi : targetMember.name) : ''} · {t.adherenceSubtitle}
            </p>
          </div>
          {targetMeds.length === 0 && !rawVitals.some((p) => p.adherence !== undefined) ? (
            <div className="flex h-[260px] items-center justify-center rounded-[16px] bg-[var(--color-control-bg)] p-6 text-center text-[14px] text-[var(--color-muted-text)]">
              {language === 'hi'
                ? 'दवा जोड़ने के बाद नियमितता ग्राफ यहाँ दिखेगा।'
                : `Add medicines for ${targetMember?.name || 'this member'} to track adherence.`}
            </div>
          ) : (
            <ChartContainer config={adherenceConfig} className="h-[260px] w-full">
              <BarChart data={adherenceData} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid vertical={false} strokeDasharray="3 3" />
                <XAxis dataKey="date" tickLine={false} axisLine={false} tickMargin={8} interval="preserveStartEnd" />
                <YAxis width={36} tickLine={false} axisLine={false} domain={[0, 100]} />
                <ChartTooltip
                  cursor={{ fill: 'var(--color-border-strong)', fillOpacity: 0.25 }}
                  content={<ChartTooltipContent />}
                />
                <Bar dataKey="adherence" fill="var(--chart-2)" radius={[6, 6, 0, 0]} maxBarSize={40} />
              </BarChart>
            </ChartContainer>
          )}
        </SurfaceCard>
      </div>

      {/* Secondary Charts Row */}
      <div className="grid min-w-0 gap-6 lg:grid-cols-2">
        <SurfaceCard className="p-5 sm:p-6">
          <div className="mb-3">
            <h2 className="font-editorial text-[22px] leading-[28px] text-[var(--color-text)]">
              {t.biomarkerChart}
            </h2>
            <p className="text-[12px] text-[var(--color-muted-text)]">
              {useRealBiomarkers
                ? 'Extracted from saved lab reports (select up to 3)'
                : t.biomarkerSubtitle}
            </p>
          </div>
          {useRealBiomarkers && availableMarkers.length > 0 && (
            <div className="mb-3 flex flex-wrap gap-1.5">
              {availableMarkers.map((mk) => {
                const active = activeMarkerKeys.includes(mk.key)
                return (
                  <button
                    key={mk.key}
                    type="button"
                    onClick={() => toggleMarkerKey(mk.key)}
                    className={`rounded-full px-3 py-1 text-[12px] font-medium cursor-pointer transition-colors ${
                      active
                        ? 'bg-[var(--color-accent)] text-[var(--color-on-accent)]'
                        : 'bg-[var(--color-control-bg)] text-[var(--color-muted-text)] hover:text-[var(--color-text)]'
                    }`}
                  >
                    {mk.label}
                  </button>
                )
              })}
            </div>
          )}
          {biomarkerSeries.length === 0 ? (
            <div className="flex h-[250px] items-center justify-center rounded-[16px] bg-[var(--color-control-bg)] p-6 text-center text-[14px] text-[var(--color-muted-text)]">
              {language === 'hi'
                ? 'लैब रिपोर्ट में बायोमार्कर जुड़ने के बाद यह ग्राफ अपडेट होगा।'
                : 'No lab biomarker entries yet. Upload a report and click Extract with BDA.'}
            </div>
          ) : (
            <ChartContainer config={biomarkerConfig} className="h-[250px] w-full">
              <AreaChart data={biomarkerSeries} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid vertical={false} strokeDasharray="3 3" />
                <XAxis dataKey="month" tickLine={false} axisLine={false} tickMargin={8} />
                <YAxis yAxisId="left" width={36} tickLine={false} axisLine={false} />
                {useDualBiomarkerAxis && (
                  <YAxis yAxisId="right" orientation="right" width={36} tickLine={false} axisLine={false} />
                )}
                <ChartTooltip content={<ChartTooltipContent />} />
                <ChartLegend content={<ChartLegendContent />} />
                {(useRealBiomarkers ? activeMarkerKeys : ['ldl', 'vitaminD']).map((key, idx) => {
                  const color = chartPalette[idx % chartPalette.length]
                  const axisId = useDualBiomarkerAxis && idx > 0 ? 'right' : 'left'
                  return (
                    <Area
                      key={key}
                      yAxisId={axisId}
                      type="monotone"
                      dataKey={key}
                      stroke={color}
                      fill={color}
                      fillOpacity={idx === 0 ? 0.08 : 0.14}
                      strokeWidth={2}
                      dot={{ r: 4, fill: color, strokeWidth: 0 }}
                      activeDot={{ r: 6 }}
                      connectNulls
                    />
                  )
                })}
              </AreaChart>
            </ChartContainer>
          )}
        </SurfaceCard>

        <SurfaceCard className="p-5 sm:p-6">
          <div className="mb-4">
            <h2 className="font-editorial text-[22px] leading-[28px] text-[var(--color-text)]">
              {t.memberOverviewChart}
            </h2>
            <p className="text-[12px] text-[var(--color-muted-text)]">
              {t.memberRecordsSubtitle}
            </p>
          </div>
          <ChartContainer config={recordsConfig} className="h-[250px] w-full">
            <BarChart data={recordsByMember} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
              <CartesianGrid vertical={false} strokeDasharray="3 3" />
              <XAxis dataKey="name" tickLine={false} axisLine={false} tickMargin={8} />
              <YAxis width={32} tickLine={false} axisLine={false} allowDecimals={false} />
              <ChartTooltip
                cursor={{ fill: 'var(--color-border-strong)', fillOpacity: 0.25 }}
                content={<ChartTooltipContent />}
              />
              <Bar dataKey="count" fill="var(--chart-1)" radius={[6, 6, 0, 0]} maxBarSize={44} />
            </BarChart>
          </ChartContainer>
        </SurfaceCard>
      </div>

      {/* Weight, SpO₂ & Temperature Trend (shown when logged for adult/child members) */}
      {hasExtraVitals && (
        <SurfaceCard className="p-5 sm:p-6">
          <div className="mb-4">
            <h2 className="font-editorial text-[22px] leading-[28px] text-[var(--color-text)]">
              {language === 'hi' ? 'वज़न, SpO₂ व तापमान ट्रेंड' : 'Weight, SpO₂ & temperature trend'}
            </h2>
            <p className="text-[12px] text-[var(--color-muted-text)]">
              {targetMember ? (language === 'hi' ? targetMember.nameHi : targetMember.name) : ''} ·{' '}
              {language === 'hi' ? 'क्रिटिकल केयर व नियमित रीडिंग' : 'From Critical Care & vital readings'}
            </p>
          </div>
          <ChartContainer config={extraVitalsConfig} className="h-[240px] w-full">
            <LineChart data={vitalsData} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
              <CartesianGrid vertical={false} strokeDasharray="3 3" />
              <XAxis dataKey="date" tickLine={false} axisLine={false} tickMargin={8} interval="preserveStartEnd" />
              <YAxis width={36} tickLine={false} axisLine={false} />
              <ChartTooltip content={<ChartTooltipContent indicator="line" />} />
              <ChartLegend content={<ChartLegendContent />} />
              <Line type="monotone" dataKey="weight" stroke="var(--chart-1)" strokeWidth={2.2} dot={{ r: 4 }} connectNulls />
              <Line type="monotone" dataKey="spo2" stroke="var(--chart-2)" strokeWidth={2.2} dot={{ r: 4 }} connectNulls />
              <Line type="monotone" dataKey="temperatureF" stroke="var(--chart-4)" strokeWidth={2.2} dot={{ r: 4 }} connectNulls />
            </LineChart>
          </ChartContainer>
        </SurfaceCard>
      )}

      {/* Add Vital Reading Modal */}
      <Modal
        open={openAddVital}
        onClose={() => setOpenAddVital(false)}
        title={language === 'hi' ? 'नई वाइटल रीडिंग जोड़ें' : 'Log vital reading'}
        subtitle={
          language === 'hi'
            ? 'रीडिंग जोड़ते ही ग्राफ तुरंत अपडेट होंगे।'
            : 'Saved readings update the Vitals trend chart immediately.'
        }
      >
        <form onSubmit={handleSaveVital} className="grid gap-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Family member">
              <Select value={vitalMemberId} onChange={(e) => setVitalMemberId(e.target.value)}>
                {members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {language === 'hi' ? m.nameHi : m.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Date">
              <Input type="date" value={vitalDate} onChange={(e) => setVitalDate(e.target.value)} />
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Systolic BP (mmHg)">
              <Input type="number" placeholder="120" value={systolic} onChange={(e) => setSystolic(e.target.value)} />
            </Field>
            <Field label="Diastolic BP (mmHg)">
              <Input type="number" placeholder="80" value={diastolic} onChange={(e) => setDiastolic(e.target.value)} />
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Fasting sugar (mg/dL)">
              <Input type="number" placeholder="95" value={sugar} onChange={(e) => setSugar(e.target.value)} />
            </Field>
            <Field label="Heart rate (bpm)">
              <Input type="number" placeholder="72" value={heartRate} onChange={(e) => setHeartRate(e.target.value)} />
            </Field>
            <Field label="Weight (kg)">
              <Input type="number" step="0.1" placeholder="65" value={weight} onChange={(e) => setWeight(e.target.value)} />
            </Field>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setOpenAddVital(false)}>
              {t.cancel}
            </Button>
            <Button variant="primary" type="submit">
              {t.save}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
