import { useEffect, useState } from 'react'
import { Cell, Pie, PieChart } from 'recharts'
import { CalendarDays, Lock, Plus } from 'lucide-react'
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from '../ui/chart'
import { Badge, Button, Field, Input, Modal, Select, SurfaceCard, Textarea } from '../ui/primitives'
import { addDays, daysBetween, formatMonthDay, formatShortDate, uid } from '../../lib/utils'
import type { CycleLog, FamilyMember, Language } from '../../types/health'

interface WomensHealthViewProps {
  t: Record<string, string>
  language: Language
  members: FamilyMember[]
  selectedMemberId?: string
  cycles: CycleLog[]
  onAddCycle: (log: CycleLog) => void
}

const SYMPTOM_OPTIONS = ['Cramps', 'Fatigue', 'Headache', 'Bloating', 'Backache', 'Mood shift']

export function WomensHealthView({
  t,
  language,
  members,
  selectedMemberId,
  cycles,
  onAddCycle,
}: WomensHealthViewProps) {
  const womensMembers = members.filter((m) => m.womensTracking || (m.sex === 'female' && !m.isSenior && m.relation !== 'pet'))
  const [activeId, setActiveId] = useState(
    selectedMemberId && womensMembers.some((m) => m.id === selectedMemberId)
      ? selectedMemberId
      : womensMembers[0]?.id || members[0]?.id || ''
  )
  const [openLog, setOpenLog] = useState(false)

  useEffect(() => {
    if (selectedMemberId && womensMembers.some((m) => m.id === selectedMemberId)) {
      setActiveId(selectedMemberId)
    }
  }, [selectedMemberId])

  const [startDate, setStartDate] = useState(() => new Date().toISOString().slice(0, 10))
  const [periodDays, setPeriodDays] = useState('5')
  const [flow, setFlow] = useState<CycleLog['flow']>('Medium')
  const [mood, setMood] = useState<CycleLog['mood']>('Steady')
  const [symptoms, setSymptoms] = useState<string[]>(['Mild cramps'])
  const [notes, setNotes] = useState('')

  const member = womensMembers.find((m) => m.id === activeId) || womensMembers[0]
  const memberLogs = [...cycles.filter((c) => c.memberId === member?.id)].sort((a, b) =>
    b.startDate.localeCompare(a.startDate)
  )

  const latest = memberLogs[0]
  const avgLength =
    memberLogs.length > 0
      ? Math.round(memberLogs.reduce((acc, c) => acc + c.lengthDays, 0) / memberLogs.length)
      : 28
  const avgPeriod =
    memberLogs.length > 0
      ? Math.round(memberLogs.reduce((acc, c) => acc + c.periodDays, 0) / memberLogs.length)
      : 5

  const todayIso = new Date().toISOString().slice(0, 10)
  const rawDay = latest ? Math.max(1, daysBetween(latest.startDate, todayIso) + 1) : 1
  const cycleDay = ((rawDay - 1) % avgLength) + 1
  const nextPredicted = latest ? addDays(latest.startDate, avgLength) : addDays(todayIso, 14)

  // Compute balanced menstrual cycle phases from avgLength & avgPeriod
  const periodLen = Math.min(avgPeriod, Math.max(3, Math.floor(avgLength * 0.25)))
  const ovulationStart = Math.max(periodLen + 4, avgLength - 16)
  const fertileLen = 5
  const follicularLen = Math.max(1, ovulationStart - periodLen - 1)
  const lutealLen = Math.max(1, avgLength - periodLen - follicularLen - fertileLen)

  const currentPhase =
    cycleDay <= periodLen
      ? language === 'hi'
        ? 'पीरियड चरण'
        : 'Period phase'
      : cycleDay <= periodLen + follicularLen
      ? language === 'hi'
        ? 'फॉलिक्युलर चरण'
        : 'Follicular phase'
      : cycleDay <= periodLen + follicularLen + fertileLen
      ? language === 'hi'
        ? 'फर्टाइल विंडो'
        : 'Fertile window'
      : language === 'hi'
      ? 'ल्यूटियल चरण'
      : 'Luteal phase'

  const phaseData = [
    {
      key: 'period',
      name: language === 'hi' ? 'पीरियड दिन' : 'Period days',
      value: periodLen,
      days: `Day 1–${periodLen}`,
      fill: 'var(--chart-5)',
    },
    {
      key: 'follicular',
      name: language === 'hi' ? 'फॉलिक्युलर' : 'Follicular',
      value: follicularLen,
      days: `Day ${periodLen + 1}–${periodLen + follicularLen}`,
      fill: 'var(--chart-4)',
    },
    {
      key: 'fertile',
      name: language === 'hi' ? 'फर्टाइल विंडो' : 'Fertile window',
      value: fertileLen,
      days: `Day ${periodLen + follicularLen + 1}–${periodLen + follicularLen + fertileLen}`,
      fill: 'var(--chart-2)',
    },
    {
      key: 'luteal',
      name: language === 'hi' ? 'ल्यूटियल' : 'Luteal',
      value: lutealLen,
      days: `Day ${periodLen + follicularLen + fertileLen + 1}–${avgLength}`,
      fill: 'var(--chart-1)',
    },
  ]

  const chartConfig: ChartConfig = {
    period: { label: phaseData[0].name, color: 'var(--chart-5)', unit: language === 'hi' ? 'दिन' : 'days' },
    follicular: { label: phaseData[1].name, color: 'var(--chart-4)', unit: language === 'hi' ? 'दिन' : 'days' },
    fertile: { label: phaseData[2].name, color: 'var(--chart-2)', unit: language === 'hi' ? 'दिन' : 'days' },
    luteal: { label: phaseData[3].name, color: 'var(--chart-1)', unit: language === 'hi' ? 'दिन' : 'days' },
  }

  const toggleSymptom = (sym: string) => {
    setSymptoms((prev) =>
      prev.includes(sym) ? prev.filter((s) => s !== sym) : [...prev, sym]
    )
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!member) return
    onAddCycle({
      id: uid('cyc'),
      memberId: member.id,
      startDate,
      lengthDays: avgLength,
      periodDays: Number(periodDays) || 5,
      flow,
      mood,
      symptoms,
      notes: notes.trim() || undefined,
    })
    setNotes('')
    setOpenLog(false)
  }

  if (!member) {
    return (
      <SurfaceCard className="p-10 text-center text-[14px] text-[var(--color-muted-text)]">
        Add a member with Women’s Health tracking enabled to use cycle insights.
      </SurfaceCard>
    )
  }

  return (
    <div className="panel-enter grid min-w-0 gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--color-border)] pb-6">
        <div>
          <h1 className="font-editorial text-[36px] leading-[40px] text-[var(--color-text)] sm:text-[42px] sm:leading-[46.2px]">
            {t.womensTitle}
          </h1>
          <p className="mt-2 max-w-[62ch] text-[14px] text-[var(--color-muted-text)]">
            {t.womensSubtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {womensMembers.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setActiveId(m.id)}
              className={`rounded-[6px] border px-3 py-1.5 text-[13px] font-medium cursor-pointer ${
                m.id === member.id
                  ? 'border-[var(--color-text)] bg-[var(--color-accent)] text-[var(--color-on-accent)]'
                  : 'border-[var(--color-border)] bg-transparent text-[var(--color-muted-text)] hover:bg-[var(--color-surface)]'
              }`}
            >
              {language === 'hi' ? m.nameHi : m.name}
            </button>
          ))}
          <Button variant="primary" onClick={() => setOpenLog(true)}>
            <Plus className="h-4 w-4" />
            {t.logPeriod}
          </Button>
        </div>
      </div>

      {/* Asymmetric editorial layout — circular ring hero + flowing summary & timeline (no 4-box KPI grid) */}
      <div className="grid min-w-0 gap-6 lg:grid-cols-[1.08fr_0.92fr] lg:items-start">
        <SurfaceCard className="p-6 sm:p-7">
          <div className="mb-5 flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <h2 className="font-editorial text-[24px] leading-[30px] text-[var(--color-text)]">
                {t.cycleTrendTitle}
              </h2>
              <p className="mt-0.5 text-[12.5px] text-[var(--color-muted-text)]">
                {t.cycleTrendSubtitle}
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--color-olive-soft)] px-3 py-1 text-[12px] font-medium text-[var(--color-olive-muted)]">
              <Lock className="h-3 w-3" />
              {language === 'hi' ? 'निजी SMS अलर्ट सक्रिय' : 'Private SMS alert on'}
            </span>
          </div>

          <div className="relative mx-auto h-[270px] w-full max-w-[310px]">
            <ChartContainer config={chartConfig} className="h-full w-full">
              <PieChart>
                <ChartTooltip
                  wrapperStyle={{ zIndex: 20 }}
                  content={<ChartTooltipContent hideLabel unit={language === 'hi' ? 'दिन' : 'days'} />}
                />
                <Pie
                  data={phaseData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={82}
                  outerRadius={114}
                  startAngle={90}
                  endAngle={-270}
                  paddingAngle={4}
                  stroke="none"
                  strokeWidth={0}
                  cornerRadius={10}
                >
                  {phaseData.map((entry) => (
                    <Cell key={entry.key} fill={entry.fill} />
                  ))}
                </Pie>
              </PieChart>
            </ChartContainer>

            {/* Centered cycle day readout inside ring */}
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className="text-[11.5px] font-medium text-[var(--color-muted-text)]">
                {currentPhase}
              </span>
              <span className="font-editorial mt-0.5 text-[36px] leading-[40px] tabular-nums text-[var(--color-text)]">
                {language === 'hi' ? `दिन ${cycleDay}` : `Day ${cycleDay}`}
              </span>
              <span className="mt-0.5 text-[12px] tabular-nums text-[var(--color-text-secondary)]">
                {language === 'hi' ? `${avgLength} दिन में से` : `of ${avgLength} days`}
              </span>
            </div>
          </div>

          {/* Flowing phase list */}
          <div className="mt-5 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-[12.5px]">
            {phaseData.map((phase) => (
              <span key={phase.key} className="inline-flex items-center gap-2 text-[var(--color-text)]">
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: phase.fill }}
                />
                <span>{phase.name}</span>
                <span className="tabular-nums text-[var(--color-muted-text)]">{phase.value}d</span>
              </span>
            ))}
          </div>

          {/* Open horizontal reading flow — replaces the 4-box KPI grid */}
          <dl className="mt-6 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-4 border-t border-[var(--color-border)] pt-5">
            <div>
              <dt className="text-[12px] text-[var(--color-muted-text)]">{t.nextPeriod}</dt>
              <dd className="font-editorial mt-0.5 text-[24px] leading-[28px] text-[var(--color-text)]">
                {formatMonthDay(nextPredicted, language)}
              </dd>
            </div>
            <div>
              <dt className="text-[12px] text-[var(--color-muted-text)]">{t.avgCycle}</dt>
              <dd className="font-editorial mt-0.5 text-[24px] leading-[28px] tabular-nums text-[var(--color-text)]">
                {avgLength} {language === 'hi' ? 'दिन' : 'days'}
              </dd>
            </div>
            <div>
              <dt className="text-[12px] text-[var(--color-muted-text)]">{t.periodLength}</dt>
              <dd className="font-editorial mt-0.5 text-[24px] leading-[28px] tabular-nums text-[var(--color-text)]">
                {avgPeriod} {language === 'hi' ? 'दिन' : 'days'}
              </dd>
            </div>
            <div>
              <dt className="text-[12px] text-[var(--color-muted-text)]">
                {language === 'hi' ? 'पिछली शुरुआत' : 'Last start'}
              </dt>
              <dd className="font-editorial mt-0.5 text-[24px] leading-[28px] text-[var(--color-text)]">
                {latest ? formatMonthDay(latest.startDate, language) : '—'}
              </dd>
            </div>
          </dl>
        </SurfaceCard>

        <SurfaceCard className="p-6 sm:p-7">
          <div className="mb-4 flex items-center gap-2">
            <CalendarDays className="h-4 w-4 text-[var(--color-muted-text)]" />
            <h2 className="font-editorial text-[24px] leading-[30px] text-[var(--color-text)]">
              {t.recentSymptoms}
            </h2>
          </div>

          <div className="divide-y divide-[var(--color-border)]">
            {memberLogs.map((log) => (
              <div key={log.id} className="py-4 first:pt-1 last:pb-1">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="text-[15px] font-medium text-[var(--color-text)]">
                    {formatShortDate(log.startDate, language)}
                  </span>
                  <span className="text-[12.5px] text-[var(--color-muted-text)]">
                    {log.flow} · {log.mood} · {log.periodDays}d
                  </span>
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {log.symptoms.map((sym) => (
                    <Badge key={sym} tone="olive">{sym}</Badge>
                  ))}
                </div>
                {log.notes && (
                  <p className="mt-2 text-[13px] leading-[19px] text-[var(--color-muted-text)]">
                    {log.notes}
                  </p>
                )}
              </div>
            ))}
          </div>
        </SurfaceCard>
      </div>

      <Modal open={openLog} onClose={() => setOpenLog(false)} title={t.logPeriod}>
        <form onSubmit={handleSubmit} className="grid gap-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Start date">
              <Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
            </Field>
            <Field label="Period days">
              <Input type="number" min="1" max="12" value={periodDays} onChange={(e) => setPeriodDays(e.target.value)} />
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Flow">
              <Select value={flow} onChange={(e) => setFlow(e.target.value as CycleLog['flow'])}>
                <option value="Light">Light</option>
                <option value="Medium">Medium</option>
                <option value="Heavy">Heavy</option>
              </Select>
            </Field>
            <Field label="Mood">
              <Select value={mood} onChange={(e) => setMood(e.target.value as CycleLog['mood'])}>
                <option value="Steady">Steady</option>
                <option value="Tired">Tired</option>
                <option value="Sensitive">Sensitive</option>
                <option value="Energetic">Energetic</option>
              </Select>
            </Field>
          </div>
          <div>
            <span className="mb-1.5 block text-[12px] font-medium text-[var(--color-muted-text)]">
              Symptoms
            </span>
            <div className="flex flex-wrap gap-2">
              {SYMPTOM_OPTIONS.map((sym) => {
                const active = symptoms.includes(sym)
                return (
                  <button
                    key={sym}
                    type="button"
                    onClick={() => toggleSymptom(sym)}
                    className={`rounded-[6px] border px-3 py-1 text-[13px] cursor-pointer ${
                      active
                        ? 'border-[var(--color-text)] bg-[var(--color-accent)] text-[var(--color-on-accent)]'
                        : 'border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text)]'
                    }`}
                  >
                    {sym}
                  </button>
                )
              })}
            </div>
          </div>
          <Field label="Notes (private)">
            <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Sleep, energy, pain relief..." />
          </Field>
          <div className="flex justify-end gap-2 border-t border-[var(--color-border)] pt-4">
            <Button variant="secondary" onClick={() => setOpenLog(false)}>{t.cancel}</Button>
            <Button variant="primary" type="submit">{t.save}</Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
