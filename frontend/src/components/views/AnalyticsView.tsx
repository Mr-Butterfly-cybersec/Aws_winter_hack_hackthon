import { useState } from 'react'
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
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from '../ui/chart'
import { SurfaceCard } from '../ui/primitives'
import { SEED_BIOMARKER_TREND } from '../../data/seedData'
import type { FamilyMember, Language, MedicalRecord, Medicine, VitalPoint } from '../../types/health'

interface AnalyticsViewProps {
  t: Record<string, string>
  language: Language
  members: FamilyMember[]
  selectedMemberId: string
  medicines: Medicine[]
  vitalsMap: Record<string, VitalPoint[]>
  records: MedicalRecord[]
}

export function AnalyticsView({
  t,
  language,
  members,
  selectedMemberId,
  medicines,
  vitalsMap,
  records,
}: AnalyticsViewProps) {
  const activeMember =
    selectedMemberId === 'all'
      ? members.find((m) => m.isSenior) || members[0]
      : members.find((m) => m.id === selectedMemberId) || members[0]

  const [focusMemberId, setFocusMemberId] = useState(activeMember?.id || members[0]?.id)
  const targetMember =
    selectedMemberId === 'all'
      ? members.find((m) => m.id === focusMemberId) || members[0]
      : activeMember

  const rawVitals = vitalsMap[targetMember?.id || ''] || []
  const targetMeds = medicines.filter((m) => m.memberId === targetMember?.id && m.active)
  const liveTodayAdherence =
    targetMeds.length > 0
      ? Math.round((targetMeds.filter((m) => m.takenToday).length / targetMeds.length) * 100)
      : 0

  // Keep the latest bar dynamically synced whenever medicines are added, toggled, or deleted
  const vitalsData =
    rawVitals.length > 0
      ? rawVitals.map((pt, idx) =>
          idx === rawVitals.length - 1
            ? { ...pt, date: language === 'hi' ? 'आज' : 'Today', adherence: liveTodayAdherence }
            : pt
        )
      : [{ date: language === 'hi' ? 'आज' : 'Today', adherence: liveTodayAdherence }]

  const vitalsConfig: ChartConfig = {
    systolic: { label: t.systolic, color: 'var(--chart-1)', unit: 'mmHg' },
    diastolic: { label: t.diastolic, color: 'var(--chart-2)', unit: 'mmHg' },
    sugar: { label: t.bloodSugar, color: 'var(--chart-4)', unit: 'mg/dL' },
  }

  const adherenceConfig: ChartConfig = {
    adherence: { label: t.adherenceChart, color: 'var(--chart-2)', unit: '%' },
  }

  const biomarkerConfig: ChartConfig = {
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

  const isPet = targetMember?.relation === 'pet'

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

        {selectedMemberId === 'all' && (
          <div className="flex flex-wrap gap-1.5">
            {members.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setFocusMemberId(m.id)}
                className={`rounded-[6px] border px-3 py-1.5 text-[13px] font-medium cursor-pointer transition-colors ${
                  targetMember?.id === m.id
                    ? 'border-[var(--color-text)] bg-[var(--color-accent)] text-[var(--color-on-accent)]'
                    : 'border-[var(--color-border)] bg-transparent text-[var(--color-muted-text)] hover:bg-[var(--color-surface)]'
                }`}
              >
                {(language === 'hi' ? m.nameHi : m.name).split(' ')[0]}
              </button>
            ))}
          </div>
        )}
      </div>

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
                {isPet ? t.petWeightSubtitle : t.vitalsSubtitle}
              </p>
            </div>
          </div>

          {isPet ? (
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
                <Line
                  type="monotone"
                  dataKey="systolic"
                  stroke="var(--chart-1)"
                  strokeWidth={2}
                  dot={{ r: 3 }}
                />
                <Line
                  type="monotone"
                  dataKey="diastolic"
                  stroke="var(--chart-2)"
                  strokeWidth={2}
                  dot={{ r: 3 }}
                />
                <Line
                  type="monotone"
                  dataKey="sugar"
                  stroke="var(--chart-4)"
                  strokeWidth={2}
                  strokeDasharray="4 3"
                  dot={{ r: 3 }}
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
          <ChartContainer config={adherenceConfig} className="h-[260px] w-full">
            <BarChart data={vitalsData} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
              <CartesianGrid vertical={false} strokeDasharray="3 3" />
              <XAxis dataKey="date" tickLine={false} axisLine={false} tickMargin={8} interval="preserveStartEnd" />
              <YAxis width={36} tickLine={false} axisLine={false} domain={[0, 100]} />
              <ChartTooltip
                cursor={{ fill: 'var(--color-border)', fillOpacity: 0.32 }}
                content={<ChartTooltipContent />}
              />
              <Bar dataKey="adherence" fill="var(--chart-2)" radius={[4, 4, 0, 0]} maxBarSize={36} />
            </BarChart>
          </ChartContainer>
        </SurfaceCard>
      </div>

      {/* Secondary Charts Row */}
      <div className="grid min-w-0 gap-6 lg:grid-cols-2">
        <SurfaceCard className="p-5 sm:p-6">
          <div className="mb-4">
            <h2 className="font-editorial text-[22px] leading-[28px] text-[var(--color-text)]">
              {t.biomarkerChart}
            </h2>
            <p className="text-[12px] text-[var(--color-muted-text)]">
              {t.biomarkerSubtitle}
            </p>
          </div>
          <ChartContainer config={biomarkerConfig} className="h-[250px] w-full">
            <AreaChart data={SEED_BIOMARKER_TREND} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
              <CartesianGrid vertical={false} strokeDasharray="3 3" />
              <XAxis dataKey="month" tickLine={false} axisLine={false} tickMargin={8} />
              <YAxis width={36} tickLine={false} axisLine={false} />
              <ChartTooltip content={<ChartTooltipContent />} />
              <ChartLegend content={<ChartLegendContent />} />
              <Area
                type="monotone"
                dataKey="ldl"
                stroke="var(--chart-1)"
                fill="var(--chart-1)"
                fillOpacity={0.08}
                strokeWidth={2}
              />
              <Area
                type="monotone"
                dataKey="vitaminD"
                stroke="var(--chart-2)"
                fill="var(--chart-2)"
                fillOpacity={0.14}
                strokeWidth={2}
              />
            </AreaChart>
          </ChartContainer>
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
                cursor={{ fill: 'var(--color-border)', fillOpacity: 0.32 }}
                content={<ChartTooltipContent />}
              />
              <Bar dataKey="count" fill="var(--chart-1)" radius={[4, 4, 0, 0]} maxBarSize={40} />
            </BarChart>
          </ChartContainer>
        </SurfaceCard>
      </div>
    </div>
  )
}
