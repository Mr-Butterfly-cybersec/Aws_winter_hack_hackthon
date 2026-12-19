import { useState } from 'react'
import { AlertTriangle, Camera, Phone, Plus, UserRound } from 'lucide-react'
import { MemberAvatar } from '../ui/MemberAvatar'
import { Button, SurfaceCard } from '../ui/primitives'
import { cn } from '../../lib/utils'
import type {
  Allergy,
  Condition,
  FamilyMember,
  Language,
  MedicalRecord,
  Medicine,
} from '../../types/health'

interface FamilyViewProps {
  t: Record<string, string>
  language: Language
  householdName: string
  members: FamilyMember[]
  medicines: Medicine[]
  records: MedicalRecord[]
  allergies: Allergy[]
  conditions: Condition[]
  onSelectMember: (id: string) => void
  onEditPhoto: (member: FamilyMember) => void
  onAddMember: () => void
  onOpenEmergency: (memberId: string) => void
}

type FamilyFilter = 'all' | 'senior' | 'womens' | 'pet'

export function FamilyView({
  t,
  language,
  householdName,
  members,
  medicines,
  records,
  allergies,
  conditions,
  onSelectMember,
  onEditPhoto,
  onAddMember,
  onOpenEmergency,
}: FamilyViewProps) {
  const [filter, setFilter] = useState<FamilyFilter>('all')

  const sorted = [...members].sort(
    (a, b) => Number(b.isSenior || b.priority) - Number(a.isSenior || a.priority)
  )

  const filtered = sorted.filter((m) => {
    if (filter === 'senior') return m.isSenior || m.priority
    if (filter === 'womens') return m.womensTracking
    if (filter === 'pet') return m.relation === 'pet'
    return true
  })

  const severeCount = allergies.filter((a) => a.severity === 'Severe').length

  const hasSeniors = members.some((m) => m.isSenior || m.priority)
  const hasWomens = members.some((m) => m.womensTracking)
  const hasPets = members.some((m) => m.relation === 'pet')

  const filters: Array<{ id: FamilyFilter; label: string; show: boolean }> = [
    { id: 'all', label: t.allFamily, show: true },
    { id: 'senior', label: t.seniorCitizen, show: hasSeniors },
    { id: 'womens', label: t.womensMode, show: hasWomens },
    { id: 'pet', label: t.pet, show: hasPets },
  ]

  return (
    <div className="panel-enter grid min-w-0 gap-7">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--color-border)] pb-5">
        <div>
          <h1 className="font-editorial text-[34px] leading-[38px] text-[var(--color-text)] sm:text-[42px] sm:leading-[46.2px]">
            {householdName || t.allFamily}
          </h1>
          <p className="mt-1.5 text-[14px] text-[var(--color-muted-text)]">
            {members.length}{' '}
            {language === 'hi'
              ? 'सदस्य'
              : members.length === 1
                ? 'member'
                : 'members'}
            {' · '}
            {allergies.length}{' '}
            {language === 'hi'
              ? 'एलर्जी'
              : allergies.length === 1
                ? 'allergy'
                : 'allergies'}
            {severeCount > 0 ? ` (${severeCount} severe)` : ''}
          </p>
        </div>

        <Button variant="primary" onClick={onAddMember}>
          <Plus className="h-4 w-4" />
          {t.addMember}
        </Button>
      </div>

      {/* Filter bubbles (shown only when relevant groups exist) */}
      {(hasSeniors || hasWomens || hasPets) && (
        <div className="flex flex-wrap gap-2">
          {filters
            .filter((f) => f.show)
            .map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilter(f.id)}
                className={cn(
                  'rounded-full px-4 py-1.5 text-[13px] font-medium transition-all cursor-pointer',
                  filter === f.id
                    ? 'bg-[var(--color-accent)] text-[var(--color-on-accent)] shadow-[var(--shadow-control)]'
                    : 'bg-[var(--color-control-bg)] text-[var(--color-muted-text)] hover:bg-[var(--color-control-hover)] hover:text-[var(--color-text)]'
                )}
              >
                {f.label}
              </button>
            ))}
        </div>
      )}

      {/* Floating G2 Bubble Grid */}
      {filtered.length === 0 ? (
        <SurfaceCard className="p-10 text-center text-[14px] text-[var(--color-muted-text)]">
          {language === 'hi'
            ? 'इस फ़िल्टर के लिए कोई सदस्य नहीं मिला।'
            : 'No family members match this filter yet.'}
        </SurfaceCard>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((m) => {
            const mMedsDue = medicines.filter(
              (med) => med.memberId === m.id && med.active && !med.takenToday
            ).length
            const mRecords = records.filter((r) => r.memberId === m.id).length
            const mConditions = conditions.filter(
              (c) => c.memberId === m.id && c.status !== 'Resolved'
            ).length
            const mAllergies = allergies.filter((a) => a.memberId === m.id)

            return (
              <div
                key={m.id}
                role="button"
                tabIndex={0}
                onClick={() => onSelectMember(m.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    onSelectMember(m.id)
                  }
                }}
                className="g2-card family-bubble-float flex flex-col justify-between gap-5 bg-[var(--color-surface)] p-6 text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--color-accent)]"
              >
                {/* Avatar + Identity */}
                <div className="flex items-start gap-4 min-w-0">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation()
                      onEditPhoto(m)
                    }}
                    title={`Update ${m.name}'s photo`}
                    className="group relative shrink-0 cursor-pointer"
                  >
                    <MemberAvatar member={m} size="xl" />
                    <span className="absolute -bottom-1 -right-1 flex h-6 w-6 items-center justify-center rounded-full bg-[var(--color-surface-solid)] text-[var(--color-text)] shadow-[var(--shadow-control)] opacity-90 group-hover:opacity-100">
                      <Camera className="h-3.5 w-3.5" />
                    </span>
                  </button>

                  <div className="min-w-0 flex-1">
                    <h2 className="font-editorial truncate text-[26px] leading-[30px] text-[var(--color-text)]">
                      {language === 'hi' ? m.nameHi : m.name}
                    </h2>
                    <p className="mt-1 text-[13px] capitalize text-[var(--color-muted-text)]">
                      {m.relation} · {m.age} yrs · {m.bloodGroup}
                      {m.species ? ` · ${m.species}` : ''}
                    </p>
                    <div className="mt-2.5 flex flex-wrap gap-1.5 text-[12px]">
                      {m.isSenior && (
                        <span className="rounded-full bg-[var(--color-olive-soft)] px-2.5 py-0.5 font-medium text-[var(--color-olive-muted)]">
                          {t.seniorCitizen}
                        </span>
                      )}
                      {m.womensTracking && (
                        <span className="rounded-full bg-[var(--color-control-bg)] px-2.5 py-0.5 font-medium text-[var(--color-text)]">
                          {language === 'hi' ? 'साइकिल' : 'Cycle'}
                        </span>
                      )}
                      {m.primaryDoctor && (
                        <span className="inline-flex max-w-full items-center gap-1 truncate rounded-full bg-[var(--color-control-bg)] px-2.5 py-0.5 text-[var(--color-muted-text)]">
                          <UserRound className="h-3 w-3 shrink-0" />
                          <span className="truncate">{m.primaryDoctor}</span>
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Live Health Summary Bubbles */}
                <div className="flex flex-wrap gap-2 text-[12.5px]">
                  <span className="rounded-full bg-[var(--color-control-bg)] px-3 py-1 font-medium text-[var(--color-text)] tabular-nums">
                    {mMedsDue} {language === 'hi' ? 'दवा बाकी' : 'due'}
                  </span>
                  <span className="rounded-full bg-[var(--color-control-bg)] px-3 py-1 font-medium text-[var(--color-muted-text)] tabular-nums">
                    {mRecords}{' '}
                    {language === 'hi'
                      ? 'रिपोर्ट'
                      : mRecords === 1
                        ? 'record'
                        : 'records'}
                  </span>
                  <span className="rounded-full bg-[var(--color-control-bg)] px-3 py-1 font-medium text-[var(--color-muted-text)] tabular-nums">
                    {mConditions}{' '}
                    {language === 'hi'
                      ? 'उपचार'
                      : mConditions === 1
                        ? 'condition'
                        : 'conditions'}
                  </span>
                </div>

                {/* Allergies Bubble Row */}
                <div className="grid gap-2 border-t border-[var(--color-border)] pt-4">
                  <div className="text-[11.5px] font-medium text-[var(--color-muted-text)]">
                    {t.allergiesHeading}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {mAllergies.length > 0 ? (
                      mAllergies.map((a) => (
                        <span
                          key={a.id}
                          className={cn(
                            'inline-flex items-center gap-1 rounded-full px-3 py-1 text-[12px] font-medium',
                            a.severity === 'Severe'
                              ? 'bg-[var(--color-urgent-soft)] text-[var(--color-urgent)]'
                              : 'bg-[var(--color-olive-soft)] text-[var(--color-olive-muted)]'
                          )}
                        >
                          {a.severity === 'Severe' && (
                            <AlertTriangle className="h-3 w-3 shrink-0" />
                          )}
                          <span>{a.allergen}</span>
                          <span className="opacity-75">· {a.severity}</span>
                        </span>
                      ))
                    ) : (
                      <span className="rounded-full bg-[var(--color-control-bg)] px-3 py-1 text-[12px] text-[var(--color-text-secondary)]">
                        {language === 'hi' ? 'कोई एलर्जी दर्ज नहीं' : 'No allergies recorded'}
                      </span>
                    )}
                  </div>
                </div>

                {/* Quick Footer Actions */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  {m.emergencyPhone ? (
                    <a
                      href={`tel:${m.emergencyPhone}`}
                      onClick={(e) => e.stopPropagation()}
                      className="inline-flex items-center gap-1.5 rounded-full bg-[var(--color-control-bg)] px-3 py-1.5 text-[12px] font-medium text-[var(--color-muted-text)] hover:text-[var(--color-text)]"
                    >
                      <Phone className="h-3 w-3" />
                      {m.emergencyPhone}
                    </a>
                  ) : (
                    <span />
                  )}

                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={(e) => {
                      e.stopPropagation()
                      onOpenEmergency(m.id)
                    }}
                    className="rounded-full text-[var(--color-urgent)] hover:bg-[var(--color-urgent-soft)]"
                  >
                    <AlertTriangle className="h-3.5 w-3.5" />
                    {t.emergencyMode}
                  </Button>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
