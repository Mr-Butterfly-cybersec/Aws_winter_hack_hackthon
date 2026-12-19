import { useEffect, useState } from 'react'
import { AlertTriangle, Check, Copy, Phone, Printer, Radio } from 'lucide-react'
import { Badge, Button, Modal, SurfaceCard } from './ui/primitives'
import { MemberAvatar } from './ui/MemberAvatar'
import type { Allergy, Condition, FamilyMember, Language, Medicine } from '../types/health'

interface EmergencyModalProps {
  open: boolean
  onClose: () => void
  t: Record<string, string>
  language: Language
  awsMode?: boolean
  members: FamilyMember[]
  initialMemberId: string
  allergies: Allergy[]
  conditions: Condition[]
  medicines: Medicine[]
  onBroadcastSos: (member: FamilyMember) => void
}

export function EmergencyModal({
  open,
  onClose,
  t,
  language,
  awsMode = false,
  members,
  initialMemberId,
  allergies,
  conditions,
  medicines,
  onBroadcastSos,
}: EmergencyModalProps) {
  const [memberId, setMemberId] = useState(initialMemberId)
  const [sosSent, setSosSent] = useState(false)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (open) {
      setMemberId(initialMemberId)
      setSosSent(false)
    }
  }, [open, initialMemberId])

  const member = members.find((m) => m.id === memberId) || members[0]
  if (!member) return null

  const memberAllergies = allergies.filter((a) => a.memberId === member.id)
  const memberConditions = conditions.filter((c) => c.memberId === member.id && c.status !== 'Resolved')
  const memberMeds = medicines.filter((m) => m.memberId === member.id && m.active)

  const handleSos = () => {
    onBroadcastSos(member)
    setSosSent(true)
    window.setTimeout(() => setSosSent(false), 3500)
  }

  const handleCopy = async () => {
    const summary = [
      `EMERGENCY MEDICAL SUMMARY — ${member.name} (${member.age}y, ${member.bloodGroup})`,
      `Emergency Contact: ${member.emergencyContact} (${member.emergencyPhone})`,
      `Primary Doctor: ${member.primaryDoctor}`,
      `Allergies: ${memberAllergies.map((a) => `${a.allergen} (${a.severity})`).join(', ') || 'None recorded'}`,
      `Conditions: ${memberConditions.map((c) => c.name).join(', ') || 'None recorded'}`,
      `Current Medicines: ${memberMeds.map((m) => `${m.name} (${m.dosage})`).join(', ') || 'None recorded'}`,
    ].join('\n')

    try {
      await navigator.clipboard.writeText(summary)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      // ignore clipboard errors in restricted browsers
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t.emergencyTitle}
      subtitle={t.emergencySubtitle}
      wide
    >
      <div className="grid gap-5">
        {/* Member selector (seniors shown first) */}
        <div className="flex flex-wrap gap-2">
          {[...members]
            .sort((a, b) => Number(b.priority || b.isSenior) - Number(a.priority || a.isSenior))
            .map((m) => {
              const active = m.id === member.id
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    setMemberId(m.id)
                    setSosSent(false)
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-[6px] border px-3 py-1.5 text-[13px] font-medium cursor-pointer transition-colors ${
                    active
                      ? 'border-[var(--color-urgent)] bg-[var(--color-urgent-soft)] text-[var(--color-urgent)]'
                      : 'border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text)] hover:border-[var(--color-border-strong)]'
                  }`}
                >
                  <span>{language === 'hi' ? m.nameHi : m.name}</span>
                  {(m.isSenior || m.priority) && (
                    <span className="text-[11px] opacity-80">· {t.seniorCitizen}</span>
                  )}
                </button>
              )
            })}
        </div>

        {/* Vital identity panel */}
        <SurfaceCard className="border-[var(--color-urgent)] bg-[var(--color-urgent-soft)] p-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <MemberAvatar member={member} size="xl" />
              <div>
                <div className="flex items-center gap-2 text-[var(--color-urgent)]">
                  <AlertTriangle className="h-4 w-4" strokeWidth={2} />
                  <span className="text-[12px] font-semibold">
                    {member.isSenior ? t.seniorCitizen : t.priority}
                  </span>
                </div>
                <h3 className="font-editorial mt-0.5 text-[30px] leading-[34px] text-[var(--color-text)]">
                  {language === 'hi' ? member.nameHi : member.name}
                </h3>
                <p className="mt-1 text-[14px] text-[var(--color-muted-text)]">
                  {member.age} yrs · {member.sex === 'female' ? 'Female' : 'Male'}
                  {member.species ? ` · ${member.species}` : ''} · {member.weightKg} kg
                </p>
              </div>
            </div>
            <div className="rounded-[8px] border border-[var(--color-urgent)] bg-[var(--color-background)] px-4 py-2 text-center">
              <div className="text-[11px] font-medium text-[var(--color-muted-text)]">
                {t.bloodGroup}
              </div>
              <div className="font-editorial text-[28px] leading-[32px] text-[var(--color-urgent)]">
                {member.bloodGroup}
              </div>
            </div>
          </div>

          <div className="mt-5 grid gap-3 border-t border-[var(--color-border)] pt-4 sm:grid-cols-2">
            <div>
              <div className="text-[12px] font-medium text-[var(--color-muted-text)]">
                {t.emergencyContact}
              </div>
              <div className="mt-0.5 text-[15px] font-medium text-[var(--color-text)]">
                {member.emergencyContact}
              </div>
              {member.emergencyPhone ? (
                <a
                  href={`tel:${member.emergencyPhone}`}
                  className="mt-1 inline-flex items-center gap-1.5 text-[14px] font-medium text-[var(--color-urgent)] underline"
                >
                  <Phone className="h-3.5 w-3.5" />
                  {member.emergencyPhone}
                </a>
              ) : (
                <p className="mt-1 text-[13px] text-[var(--color-muted-text)]">
                  {language === 'hi' ? 'कोई आपातकालीन फ़ोन दर्ज नहीं है।' : 'No emergency phone recorded.'}
                </p>
              )}
            </div>
            <div>
              <div className="text-[12px] font-medium text-[var(--color-muted-text)]">
                {t.primaryPhysician}
              </div>
              <div className="mt-0.5 text-[15px] font-medium text-[var(--color-text)]">
                {member.primaryDoctor}
              </div>
              <div className="mt-1 text-[13px] text-[var(--color-muted-text)]">
                {member.notes || 'Keep ID and recent lab summary ready.'}
              </div>
            </div>
          </div>
        </SurfaceCard>

        {/* Critical allergies */}
        <div className="grid gap-4 sm:grid-cols-2">
          <SurfaceCard className="p-4">
            <h4 className="mb-2.5 text-[14px] font-medium text-[var(--color-text)]">
              {t.criticalAllergies}
            </h4>
            {memberAllergies.length === 0 ? (
              <p className="text-[13px] text-[var(--color-muted-text)]">None recorded.</p>
            ) : (
              <ul className="grid gap-2">
                {memberAllergies.map((a) => (
                  <li key={a.id} className="flex items-start justify-between gap-2 text-[13px]">
                    <div>
                      <div className="font-medium text-[var(--color-text)]">{a.allergen}</div>
                      <div className="text-[var(--color-muted-text)]">{a.reaction}</div>
                    </div>
                    <Badge tone={a.severity === 'Severe' ? 'urgent' : 'neutral'}>
                      {a.severity}
                    </Badge>
                  </li>
                ))}
              </ul>
            )}
          </SurfaceCard>

          <SurfaceCard className="p-4">
            <h4 className="mb-2.5 text-[14px] font-medium text-[var(--color-text)]">
              {language === 'hi' ? 'सक्रिय दवाइयाँ' : 'Active medicines'}
            </h4>
            {memberMeds.length === 0 ? (
              <p className="text-[13px] text-[var(--color-muted-text)]">{t.emptyMeds}</p>
            ) : (
              <ul className="grid gap-2">
                {memberMeds.map((m) => (
                  <li key={m.id} className="text-[13px]">
                    <span className="font-medium text-[var(--color-text)]">{m.name}</span>
                    <span className="text-[var(--color-muted-text)]"> · {m.dosage} ({m.frequency})</span>
                  </li>
                ))}
              </ul>
            )}
          </SurfaceCard>
        </div>

        {/* Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--color-border)] pt-4">
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="secondary" onClick={handleCopy}>
              {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              {copied ? t.copied : t.copySummary}
            </Button>
            <Button variant="secondary" onClick={() => window.print()}>
              <Printer className="h-4 w-4" />
              {t.printCard}
            </Button>
          </div>
          <Button variant="urgent" onClick={handleSos}>
            <Radio className="h-4 w-4" />
            {sosSent
              ? awsMode
                ? language === 'hi'
                  ? 'आपातकालीन अलर्ट (Demo) दिखाया गया'
                  : 'Emergency alert triggered (Demo + Email)'
                : t.sosSent
              : awsMode
                ? language === 'hi'
                  ? 'आपातकालीन SOS अलर्ट भेजें'
                  : 'Trigger Emergency SOS Alert'
                : t.broadcastSos}
          </Button>
        </div>
      </div>
    </Modal>
  )
}
