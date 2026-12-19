import { useState } from 'react'
import { Calendar, MapPin, PawPrint, Phone, Plus, Trash2 } from 'lucide-react'
import { Badge, Button, Field, Input, Modal, Select, SurfaceCard, Textarea } from '../ui/primitives'
import { formatShortDate, uid } from '../../lib/utils'
import type { Doctor, FamilyMember, Language } from '../../types/health'

interface DoctorsViewProps {
  t: Record<string, string>
  language: Language
  members: FamilyMember[]
  selectedMemberId: string
  doctors: Doctor[]
  onAddDoctor: (doc: Doctor) => void
  onDeleteDoctor?: (id: string) => void
}

export function DoctorsView({
  t,
  language,
  members,
  selectedMemberId,
  doctors,
  onAddDoctor,
  onDeleteDoctor,
}: DoctorsViewProps) {
  const [openAdd, setOpenAdd] = useState(false)
  const [name, setName] = useState('')
  const [specialty, setSpecialty] = useState('')
  const [clinic, setClinic] = useState('')
  const [phone, setPhone] = useState('')
  const [memberId, setMemberId] = useState(selectedMemberId === 'all' ? members[0]?.id || '' : selectedMemberId)
  const [nextAppointment, setNextAppointment] = useState('')
  const [nextReason, setNextReason] = useState('')
  const [notes, setNotes] = useState('')

  const filtered =
    selectedMemberId === 'all'
      ? doctors
      : doctors.filter((d) => d.memberIds.includes(selectedMemberId))

  const getMember = (id: string) => members.find((m) => m.id === id)

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const destMemberId = memberId || members[0]?.id
    if (!name.trim() || !destMemberId) return
    onAddDoctor({
      id: uid('doc'),
      name: name.trim(),
      specialty: specialty.trim() || 'General Physician',
      clinic: clinic.trim() || 'Local Clinic',
      phone: phone.trim() || '+91 11 4000 0000',
      memberIds: [destMemberId],
      nextAppointment: nextAppointment || undefined,
      nextReason: nextReason.trim() || undefined,
      notes: notes.trim() || undefined,
      isVet: specialty.toLowerCase().includes('vet'),
    })
    setName('')
    setSpecialty('')
    setClinic('')
    setPhone('')
    setNextAppointment('')
    setNextReason('')
    setNotes('')
    setOpenAdd(false)
  }

  return (
    <div className="panel-enter grid min-w-0 gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--color-border)] pb-6">
        <div>
          <h1 className="font-editorial text-[36px] leading-[40px] text-[var(--color-text)] sm:text-[42px] sm:leading-[46.2px]">
            {t.doctorsTitle}
          </h1>
          <p className="mt-2 max-w-[62ch] text-[14px] text-[var(--color-muted-text)]">
            {t.doctorsSubtitle}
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
          {t.addDoctor}
        </Button>
      </div>

      {filtered.length === 0 ? (
        <SurfaceCard className="p-10 text-center text-[14px] text-[var(--color-muted-text)]">
          No doctors added yet. Click <strong>{t.addDoctor}</strong> to save a physician or vet and upcoming appointment.
        </SurfaceCard>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filtered.map((doc) => (
            <SurfaceCard key={doc.id} className="flex flex-col justify-between gap-4 p-5">
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="font-editorial text-[24px] leading-[30px] text-[var(--color-text)]">
                      {doc.name}
                    </h3>
                    <p className="mt-0.5 text-[13px] text-[var(--color-muted-text)]">{doc.specialty}</p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {doc.isVet && (
                      <Badge tone="outline">
                        <PawPrint className="h-3 w-3" /> Vet
                      </Badge>
                    )}
                    {onDeleteDoctor && (
                      <button
                        type="button"
                        onClick={() => onDeleteDoctor(doc.id)}
                        aria-label={t.delete}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] text-[var(--color-muted-text)] hover:bg-[var(--color-urgent-soft)] hover:text-[var(--color-urgent)] cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>

              <div className="mt-4 grid gap-2 text-[13px] text-[var(--color-muted-text)]">
                <div className="flex items-center gap-2">
                  <MapPin className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                  <span>{doc.clinic}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Phone className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                  <a href={`tel:${doc.phone}`} className="underline hover:text-[var(--color-text)]">
                    {doc.phone}
                  </a>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap gap-1.5">
                {doc.memberIds.map((id) => {
                  const m = getMember(id)
                  return m ? (
                    <Badge key={id} tone={m.isSenior ? 'olive' : 'neutral'}>
                      {language === 'hi' ? m.nameHi : m.name}
                    </Badge>
                  ) : null
                })}
              </div>
            </div>

            <div className="rounded-[8px] border border-[var(--color-border)] bg-[var(--color-background)] p-3.5 text-[13px]">
              <div className="flex items-center gap-1.5 text-[12px] font-medium text-[var(--color-muted-text)]">
                <Calendar className="h-3.5 w-3.5" />
                {t.nextAppointment}
              </div>
              <div className="mt-1 font-medium text-[var(--color-text)]">
                {doc.nextAppointment
                  ? formatShortDate(doc.nextAppointment, language)
                  : 'No appointment scheduled'}
              </div>
              {doc.nextReason && (
                <div className="mt-0.5 text-[var(--color-muted-text)]">{doc.nextReason}</div>
              )}
              {doc.notes && (
                <div className="mt-1.5 text-[12px] text-[var(--color-text-secondary)]">{doc.notes}</div>
              )}
            </div>
          </SurfaceCard>
          ))}
        </div>
      )}

      <Modal open={openAdd} onClose={() => setOpenAdd(false)} title={t.addDoctor}>
        <form onSubmit={handleSubmit} className="grid gap-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Doctor name *">
              <Input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Dr. ..." />
            </Field>
            <Field label="Specialty">
              <Input value={specialty} onChange={(e) => setSpecialty(e.target.value)} placeholder="Cardiology, Vet, etc." />
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Clinic / Hospital">
              <Input value={clinic} onChange={(e) => setClinic(e.target.value)} />
            </Field>
            <Field label="Phone">
              <Input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+91 ..." />
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Assigned member">
              <Select value={memberId} onChange={(e) => setMemberId(e.target.value)}>
                {members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {language === 'hi' ? m.nameHi : m.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Next appointment">
              <Input type="date" value={nextAppointment} onChange={(e) => setNextAppointment(e.target.value)} />
            </Field>
          </div>
          <Field label="Reason for visit">
            <Input value={nextReason} onChange={(e) => setNextReason(e.target.value)} placeholder="Routine review, lab check..." />
          </Field>
          <Field label="Notes">
            <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} />
          </Field>
          <div className="flex justify-end gap-2 border-t border-[var(--color-border)] pt-4">
            <Button variant="secondary" onClick={() => setOpenAdd(false)}>{t.cancel}</Button>
            <Button variant="primary" type="submit">{t.save}</Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
