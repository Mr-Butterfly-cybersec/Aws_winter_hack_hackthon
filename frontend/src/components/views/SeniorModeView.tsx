import { useEffect, useState } from 'react'
import { AlertTriangle, Check, Phone } from 'lucide-react'
import { Badge, Button, SurfaceCard } from '../ui/primitives'
import { MemberAvatar } from '../ui/MemberAvatar'
import type { Allergy, Doctor, FamilyMember, Language, Medicine, VitalPoint } from '../../types/health'
import { formatShortDate } from '../../lib/utils'

interface SeniorModeViewProps {
  t: Record<string, string>
  language: Language
  members: FamilyMember[]
  selectedMemberId?: string
  medicines: Medicine[]
  allergies: Allergy[]
  doctors: Doctor[]
  vitalsMap: Record<string, VitalPoint[]>
  onToggleTaken: (id: string) => void
  onOpenEmergency: (memberId: string) => void
  onSwitchLargeText: () => void
}

export function SeniorModeView({
  t,
  language,
  members,
  selectedMemberId,
  medicines,
  allergies,
  doctors,
  vitalsMap,
  onToggleTaken,
  onOpenEmergency,
  onSwitchLargeText,
}: SeniorModeViewProps) {
  const seniors = members.filter((m) => m.isSenior || m.priority)
  const [activeId, setActiveId] = useState(
    selectedMemberId && seniors.some((m) => m.id === selectedMemberId)
      ? selectedMemberId
      : seniors[0]?.id || members[0]?.id || ''
  )

  useEffect(() => {
    if (selectedMemberId && seniors.some((m) => m.id === selectedMemberId)) {
      setActiveId(selectedMemberId)
    }
  }, [selectedMemberId])
  const senior = seniors.find((m) => m.id === activeId) || seniors[0]

  if (!senior) {
    return (
      <SurfaceCard className="p-10 text-center text-[14px] text-[var(--color-muted-text)]">
        Mark a family member as Senior priority to enable this dedicated view.
      </SurfaceCard>
    )
  }

  const seniorMeds = medicines.filter((m) => m.memberId === senior.id && m.active)
  const seniorAllergies = allergies.filter((a) => a.memberId === senior.id)
  const seniorDoc = doctors.find((d) => d.memberIds.includes(senior.id))
  const latestVital = (vitalsMap[senior.id] || []).slice(-1)[0]

  return (
    <div className="panel-enter grid min-w-0 gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--color-border)] pb-6">
        <div>
          <h1 className="font-editorial text-[38px] leading-[42px] text-[var(--color-text)] sm:text-[46px] sm:leading-[50px]">
            {t.seniorTitle}
          </h1>
          <p className="mt-2 max-w-[60ch] text-[16px] leading-[24px] text-[var(--color-muted-text)]">
            {t.seniorSubtitle}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" size="lg" onClick={onSwitchLargeText}>
            A+ {t.sizeXL}
          </Button>
          <Button variant="urgent" size="lg" onClick={() => onOpenEmergency(senior.id)}>
            <AlertTriangle className="h-5 w-5" />
            {t.openEmergency}
          </Button>
        </div>
      </div>

      {/* Senior member selector */}
      <div className="flex flex-wrap gap-2">
        {seniors.map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() => setActiveId(s.id)}
            className={`inline-flex items-center gap-2 rounded-[8px] border px-4 py-2.5 text-[16px] font-medium cursor-pointer transition-colors ${
              s.id === senior.id
                ? 'border-[var(--color-text)] bg-[var(--color-accent)] text-[var(--color-on-accent)]'
                : 'border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text)]'
            }`}
          >
            <MemberAvatar member={s} size="sm" />
            <span>{language === 'hi' ? s.nameHi : s.name}</span>
            <span className="opacity-75">· {s.age} yrs</span>
          </button>
        ))}
      </div>

      {/* High-readability Vitals & Doctor Row */}
      <div className="grid gap-4 md:grid-cols-3">
        <SurfaceCard className="p-5">
          <div className="text-[13px] font-medium text-[var(--color-muted-text)]">{t.latestVitals}</div>
          <div className="font-editorial mt-2 text-[34px] leading-[38px] tabular-nums text-[var(--color-text)]">
            {latestVital?.systolic && latestVital?.diastolic
              ? `${latestVital.systolic}/${latestVital.diastolic}`
              : '—'}
          </div>
          <div className="mt-1 text-[14px] text-[var(--color-muted-text)]">
            Blood pressure · Sugar {latestVital?.sugar ?? '—'} mg/dL
          </div>
        </SurfaceCard>

        <SurfaceCard className="p-5">
          <div className="text-[13px] font-medium text-[var(--color-muted-text)]">{t.primaryPhysician}</div>
          <div className="font-editorial mt-2 text-[26px] leading-[32px] text-[var(--color-text)]">
            {seniorDoc?.name || senior.primaryDoctor}
          </div>
          <div className="mt-1 text-[14px] text-[var(--color-muted-text)]">
            {seniorDoc?.nextAppointment
              ? `Next: ${formatShortDate(seniorDoc.nextAppointment, language)}`
              : seniorDoc?.clinic || ''}
          </div>
        </SurfaceCard>

        <SurfaceCard className="p-5">
          <div className="text-[13px] font-medium text-[var(--color-muted-text)]">{t.emergencyContact}</div>
          <div className="mt-2 text-[18px] font-medium text-[var(--color-text)]">
            {senior.emergencyContact}
          </div>
          <a
            href={`tel:${senior.emergencyPhone}`}
            className="mt-2 inline-flex items-center gap-2 text-[16px] font-medium text-[var(--color-urgent)] underline"
          >
            <Phone className="h-4 w-4" />
            {senior.emergencyPhone}
          </a>
        </SurfaceCard>
      </div>

      {/* Large One-Tap Medicine List */}
      <SurfaceCard className="p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-editorial text-[28px] leading-[34px] text-[var(--color-text)]">
            {t.todayCheckIn}
          </h2>
          {seniorAllergies.length > 0 && (
            <Badge tone="urgent">
              <AlertTriangle className="h-3.5 w-3.5" />
              Allergy: {seniorAllergies.map((a) => a.allergen).join(', ')}
            </Badge>
          )}
        </div>

        <div className="grid gap-3">
          {seniorMeds.length === 0 ? (
            <div className="rounded-[12px] bg-[var(--color-control-bg)] px-4 py-6 text-center text-[15px] text-[var(--color-muted-text)]">
              No active medicines logged for {language === 'hi' ? senior.nameHi : senior.name} yet.
            </div>
          ) : (
            seniorMeds.map((med) => (
            <div
              key={med.id}
              className="flex flex-wrap items-center justify-between gap-4 rounded-[8px] border border-[var(--color-border)] bg-[var(--color-background)] p-4"
            >
              <div>
                <div className="text-[18px] font-medium text-[var(--color-text)]">{med.name}</div>
                <div className="mt-0.5 text-[15px] text-[var(--color-muted-text)]">
                  {med.dosage} · {med.times.join(', ')} · {med.withFood ? t.withFood : t.withoutFood}
                </div>
              </div>
              <Button
                variant={med.takenToday ? 'secondary' : 'primary'}
                size="lg"
                onClick={() => onToggleTaken(med.id)}
                className="min-w-[160px]"
              >
                {med.takenToday ? (
                  <>
                    <Check className="h-5 w-5 text-[var(--color-olive-muted)]" />
                    {t.taken}
                  </>
                ) : (
                  t.markTaken
                )}
              </Button>
            </div>
          ))
          )}
        </div>
      </SurfaceCard>
    </div>
  )
}
