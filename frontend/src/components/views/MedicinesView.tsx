import { useState } from 'react'
import { Bell, Check, MessageSquare, Plus, Trash2 } from 'lucide-react'
import { Badge, Button, Field, Input, Modal, Select, SurfaceCard } from '../ui/primitives'
import { MemberAvatar } from '../ui/MemberAvatar'
import { uid } from '../../lib/utils'
import type { FamilyMember, Language, Medicine, MedicineTime } from '../../types/health'

interface MedicinesViewProps {
  t: Record<string, string>
  language: Language
  members: FamilyMember[]
  selectedMemberId: string
  medicines: Medicine[]
  onToggleTaken: (id: string) => void
  onToggleAlert: (id: string, channel: 'alexaAlert' | 'smsAlert') => void
  onAddMedicine: (med: Medicine) => void
  onDeleteMedicine: (id: string) => void
}

export function MedicinesView({
  t,
  language,
  members,
  selectedMemberId,
  medicines,
  onToggleTaken,
  onToggleAlert,
  onAddMedicine,
  onDeleteMedicine,
}: MedicinesViewProps) {
  const [openAdd, setOpenAdd] = useState(false)
  const [memberId, setMemberId] = useState(
    selectedMemberId === 'all' ? members[0]?.id || '' : selectedMemberId
  )
  const [name, setName] = useState('')
  const [dosage, setDosage] = useState('1 tablet')
  const [frequency, setFrequency] = useState('Once daily')
  const [timeSlot, setTimeSlot] = useState<MedicineTime>('Morning')
  const [prescribedBy, setPrescribedBy] = useState('')
  const [purpose, setPurpose] = useState('')
  const [daysLeft, setDaysLeft] = useState('30')
  const [withFood, setWithFood] = useState(true)
  const [alexaAlert, setAlexaAlert] = useState(true)
  const [smsAlert, setSmsAlert] = useState(true)

  const filtered =
    selectedMemberId === 'all'
      ? medicines
      : medicines.filter((m) => m.memberId === selectedMemberId)

  const getMember = (id: string) => members.find((m) => m.id === id)

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const destMemberId = memberId || members[0]?.id
    if (!name.trim() || !destMemberId) return
    onAddMedicine({
      id: uid('med'),
      memberId: destMemberId,
      name: name.trim(),
      dosage: dosage.trim() || '1 tablet',
      frequency: frequency.trim() || 'Once daily',
      times: [timeSlot],
      withFood,
      prescribedBy: prescribedBy.trim() || 'Family Physician',
      purpose: purpose.trim() || 'General care',
      refillsLeft: 2,
      daysLeft: Number(daysLeft) || 30,
      takenToday: false,
      alexaAlert,
      smsAlert,
      active: true,
    })
    setName('')
    setPurpose('')
    setOpenAdd(false)
  }

  return (
    <div className="panel-enter grid min-w-0 gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--color-border)] pb-6">
        <div>
          <h1 className="font-editorial text-[36px] leading-[40px] text-[var(--color-text)] sm:text-[42px] sm:leading-[46.2px]">
            {t.medicinesTitle}
          </h1>
          <p className="mt-2 max-w-[62ch] text-[14px] text-[var(--color-muted-text)]">
            {t.medicinesSubtitle}
          </p>
        </div>
        <Button
          variant="primary"
          onClick={() => {
            setMemberId(selectedMemberId === 'all' ? members[0]?.id || '' : selectedMemberId)
            setOpenAdd(true)
          }}
        >
          <Plus className="h-4 w-4" />
          {t.addMedicine}
        </Button>
      </div>

      {filtered.length === 0 ? (
        <SurfaceCard className="p-10 text-center text-[14px] text-[var(--color-muted-text)]">
          {t.emptyMeds}
        </SurfaceCard>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filtered.map((med) => {
            const mem = getMember(med.memberId)
            return (
              <SurfaceCard key={med.id} className="flex flex-col justify-between gap-4 p-5">
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="text-[16px] font-medium text-[var(--color-text)]">{med.name}</h3>
                      <p className="mt-0.5 text-[13px] text-[var(--color-muted-text)]">
                        {med.purpose} · {med.dosage}
                      </p>
                    </div>
                    {mem && (
                      <span className="inline-flex shrink-0 items-center gap-1.5 text-[12.5px] text-[var(--color-muted-text)]">
                        <MemberAvatar member={mem} size="xs" />
                        {(language === 'hi' ? mem.nameHi : mem.name).split(' ')[0]}
                      </span>
                    )}
                  </div>

                  <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-[var(--color-border)] pt-3 text-[13px]">
                    <div>
                      <dt className="text-[12px] text-[var(--color-text-secondary)]">{t.frequency}</dt>
                      <dd className="mt-0.5 text-[var(--color-text)]">
                        {med.frequency} ({med.times.join(', ')})
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[12px] text-[var(--color-text-secondary)]">{t.prescribedBy}</dt>
                      <dd className="mt-0.5 text-[var(--color-text)]">{med.prescribedBy}</dd>
                    </div>
                    <div>
                      <dt className="text-[12px] text-[var(--color-text-secondary)]">{t.refillsLeft}</dt>
                      <dd className="mt-0.5 flex items-center gap-2 text-[var(--color-text)] tabular-nums">
                        <span>{med.refillsLeft}</span>
                        <Badge tone={med.daysLeft <= 7 ? 'urgent' : 'outline'}>
                          {med.daysLeft} {t.daysLeft}
                        </Badge>
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[12px] text-[var(--color-text-secondary)]">Timing</dt>
                      <dd className="mt-0.5 text-[var(--color-text)]">
                        {med.withFood ? t.withFood : t.withoutFood}
                      </dd>
                    </div>
                  </dl>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--color-border)] pt-3">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onToggleAlert(med.id, 'alexaAlert')}
                      className={`inline-flex items-center gap-1 rounded-[6px] border px-2.5 py-1 text-[12px] font-medium cursor-pointer transition-colors ${
                        med.alexaAlert
                          ? 'border-[var(--color-olive-muted)] bg-[var(--color-olive-soft)] text-[var(--color-olive-muted)]'
                          : 'border-[var(--color-border)] bg-transparent text-[var(--color-text-secondary)]'
                      }`}
                    >
                      <Bell className="h-3.5 w-3.5" />
                      Alexa
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleAlert(med.id, 'smsAlert')}
                      className={`inline-flex items-center gap-1 rounded-[6px] border px-2.5 py-1 text-[12px] font-medium cursor-pointer transition-colors ${
                        med.smsAlert
                          ? 'border-[var(--color-olive-muted)] bg-[var(--color-olive-soft)] text-[var(--color-olive-muted)]'
                          : 'border-[var(--color-border)] bg-transparent text-[var(--color-text-secondary)]'
                      }`}
                    >
                      <MessageSquare className="h-3.5 w-3.5" />
                      SMS
                    </button>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <Button
                      variant={med.takenToday ? 'secondary' : 'primary'}
                      size="sm"
                      onClick={() => onToggleTaken(med.id)}
                    >
                      {med.takenToday ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-[var(--color-olive-muted)]" />
                          {t.taken}
                        </>
                      ) : (
                        t.markTaken
                      )}
                    </Button>
                    <button
                      type="button"
                      onClick={() => onDeleteMedicine(med.id)}
                      aria-label={t.delete}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] border border-[var(--color-border)] text-[var(--color-muted-text)] hover:text-[var(--color-urgent)] cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </SurfaceCard>
            )
          })}
        </div>
      )}

      <Modal open={openAdd} onClose={() => setOpenAdd(false)} title={t.addMedicine}>
        <form onSubmit={handleSubmit} className="grid gap-4">
          <Field label="Family member">
            <Select value={memberId} onChange={(e) => setMemberId(e.target.value)}>
              {members.map((m) => (
                <option key={m.id} value={m.id}>
                  {language === 'hi' ? m.nameHi : m.name} ({m.relation})
                </option>
              ))}
            </Select>
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Medicine name *">
              <Input required value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Amlodipine 5 mg" />
            </Field>
            <Field label={t.dosage}>
              <Input value={dosage} onChange={(e) => setDosage(e.target.value)} />
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label={t.frequency}>
              <Input value={frequency} onChange={(e) => setFrequency(e.target.value)} />
            </Field>
            <Field label="Time slot">
              <Select value={timeSlot} onChange={(e) => setTimeSlot(e.target.value as MedicineTime)}>
                <option value="Morning">Morning</option>
                <option value="Afternoon">Afternoon</option>
                <option value="Evening">Evening</option>
                <option value="Night">Night</option>
              </Select>
            </Field>
            <Field label="Days left">
              <Input type="number" min="1" value={daysLeft} onChange={(e) => setDaysLeft(e.target.value)} />
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={t.prescribedBy}>
              <Input value={prescribedBy} onChange={(e) => setPrescribedBy(e.target.value)} placeholder="Dr. ..." />
            </Field>
            <Field label="Purpose">
              <Input value={purpose} onChange={(e) => setPurpose(e.target.value)} placeholder="e.g. BP control" />
            </Field>
          </div>
          <div className="flex flex-wrap gap-5 rounded-[8px] border border-[var(--color-border)] bg-[var(--color-surface)] p-3 text-[13px]">
            <label className="flex cursor-pointer items-center gap-2">
              <input type="checkbox" checked={withFood} onChange={(e) => setWithFood(e.target.checked)} className="accent-[var(--color-accent)]" />
              {t.withFood}
            </label>
            <label className="flex cursor-pointer items-center gap-2">
              <input type="checkbox" checked={alexaAlert} onChange={(e) => setAlexaAlert(e.target.checked)} className="accent-[var(--color-accent)]" />
              Alexa reminder
            </label>
            <label className="flex cursor-pointer items-center gap-2">
              <input type="checkbox" checked={smsAlert} onChange={(e) => setSmsAlert(e.target.checked)} className="accent-[var(--color-accent)]" />
              SMS reminder
            </label>
          </div>
          <div className="flex justify-end gap-2 border-t border-[var(--color-border)] pt-4">
            <Button variant="secondary" onClick={() => setOpenAdd(false)}>{t.cancel}</Button>
            <Button variant="primary" type="submit">{t.save}</Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
