import { useState } from 'react'
import { AlertTriangle, Plus, Stethoscope, Trash2 } from 'lucide-react'
import { Badge, Button, Field, Input, Modal, Select, SurfaceCard, Textarea } from '../ui/primitives'
import { formatShortDate, uid } from '../../lib/utils'
import type { Allergy, Condition, FamilyMember, Language } from '../../types/health'

interface ConditionsViewProps {
  t: Record<string, string>
  language: Language
  members: FamilyMember[]
  selectedMemberId: string
  allergies: Allergy[]
  conditions: Condition[]
  onAddAllergy: (a: Allergy) => void
  onDeleteAllergy?: (id: string) => void
  onAddCondition: (c: Condition) => void
  onDeleteCondition?: (id: string) => void
}

export function ConditionsView({
  t,
  language,
  members,
  selectedMemberId,
  allergies,
  conditions,
  onAddAllergy,
  onDeleteAllergy,
  onAddCondition,
  onDeleteCondition,
}: ConditionsViewProps) {
  const [openAllergy, setOpenAllergy] = useState(false)
  const [openCondition, setOpenCondition] = useState(false)

  const defaultMem = selectedMemberId === 'all' ? members[0]?.id || '' : selectedMemberId
  const [algMem, setAlgMem] = useState(defaultMem)
  const [allergen, setAllergen] = useState('')
  const [algType, setAlgType] = useState<Allergy['type']>('Medicine')
  const [severity, setSeverity] = useState<Allergy['severity']>('Moderate')
  const [reaction, setReaction] = useState('')

  const [conMem, setConMem] = useState(defaultMem)
  const [conName, setConName] = useState('')
  const [conStatus, setConStatus] = useState<Condition['status']>('Active')
  const [treatment, setTreatment] = useState('')
  const [doctorName, setDoctorName] = useState('')
  const [nextReview, setNextReview] = useState('')
  const [conNotes, setConNotes] = useState('')

  const filteredAllergies =
    selectedMemberId === 'all'
      ? allergies
      : allergies.filter((a) => a.memberId === selectedMemberId)
  const filteredConditions =
    selectedMemberId === 'all'
      ? conditions
      : conditions.filter((c) => c.memberId === selectedMemberId)

  const getMember = (id: string) => members.find((m) => m.id === id)

  const submitAllergy = (e: React.FormEvent) => {
    e.preventDefault()
    const destMemberId = algMem || members[0]?.id
    if (!allergen.trim() || !destMemberId) return
    onAddAllergy({
      id: uid('alg'),
      memberId: destMemberId,
      allergen: allergen.trim(),
      type: algType,
      severity,
      reaction: reaction.trim() || 'Avoid exposure',
      diagnosedYear: new Date().getFullYear(),
    })
    setAllergen('')
    setReaction('')
    setOpenAllergy(false)
  }

  const submitCondition = (e: React.FormEvent) => {
    e.preventDefault()
    const destMemberId = conMem || members[0]?.id
    if (!conName.trim() || !destMemberId) return
    onAddCondition({
      id: uid('con'),
      memberId: destMemberId,
      name: conName.trim(),
      status: conStatus,
      diagnosedYear: new Date().getFullYear(),
      currentTreatment: treatment.trim() || 'Under clinician guidance',
      doctorName: doctorName.trim() || 'Family Physician',
      nextReview: nextReview || undefined,
      notes: conNotes.trim() || undefined,
    })
    setConName('')
    setTreatment('')
    setConNotes('')
    setOpenCondition(false)
  }

  return (
    <div className="panel-enter grid min-w-0 gap-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--color-border)] pb-6">
        <div>
          <h1 className="font-editorial text-[36px] leading-[40px] text-[var(--color-text)] sm:text-[42px] sm:leading-[46.2px]">
            {t.conditionsTitle}
          </h1>
          <p className="mt-2 max-w-[62ch] text-[14px] text-[var(--color-muted-text)]">
            {t.conditionsSubtitle}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="secondary"
            onClick={() => {
              setAlgMem(defaultMem)
              setOpenAllergy(true)
            }}
          >
            <Plus className="h-4 w-4" />
            {t.addAllergy}
          </Button>
          <Button
            variant="primary"
            onClick={() => {
              setConMem(defaultMem)
              setOpenCondition(true)
            }}
          >
            <Plus className="h-4 w-4" />
            {t.addCondition}
          </Button>
        </div>
      </div>

      {/* Allergies */}
      <section className="grid gap-4">
        <div className="flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 text-[var(--color-urgent)]" />
          <h2 className="font-editorial text-[26px] leading-[32px] text-[var(--color-text)]">
            {t.allergiesHeading}
          </h2>
        </div>
        {filteredAllergies.length === 0 ? (
          <SurfaceCard className="p-8 text-center text-[14px] text-[var(--color-muted-text)]">
            No allergies recorded yet.
          </SurfaceCard>
        ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filteredAllergies.map((a) => {
            const mem = getMember(a.memberId)
            return (
              <SurfaceCard key={a.id} className="p-5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-[15px] font-medium text-[var(--color-text)]">{a.allergen}</h3>
                    <p className="mt-0.5 text-[12px] text-[var(--color-text-secondary)]">
                      {a.type} · Since {a.diagnosedYear}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Badge tone={a.severity === 'Severe' ? 'urgent' : a.severity === 'Moderate' ? 'neutral' : 'outline'}>
                      {a.severity}
                    </Badge>
                    {onDeleteAllergy && (
                      <button
                        type="button"
                        onClick={() => onDeleteAllergy(a.id)}
                        aria-label={t.delete}
                        className="inline-flex h-7 w-7 items-center justify-center rounded-[6px] text-[var(--color-muted-text)] hover:bg-[var(--color-urgent-soft)] hover:text-[var(--color-urgent)] cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
                <p className="mt-3 text-[13px] leading-[19px] text-[var(--color-muted-text)]">
                  {a.reaction}
                </p>
                {mem && (
                  <div className="mt-3 border-t border-[var(--color-border)] pt-2.5 text-[12px] font-medium text-[var(--color-text)]">
                    {language === 'hi' ? mem.nameHi : mem.name}
                  </div>
                )}
              </SurfaceCard>
            )
          })}
        </div>
        )}
      </section>

      {/* Conditions & Current Treatment */}
      <section className="grid gap-4">
        <div className="flex items-center gap-2">
          <Stethoscope className="h-4 w-4 text-[var(--color-olive-muted)]" />
          <h2 className="font-editorial text-[26px] leading-[32px] text-[var(--color-text)]">
            {t.conditionsHeading}
          </h2>
        </div>

        {filteredConditions.length === 0 ? (
          <SurfaceCard className="p-8 text-center text-[14px] text-[var(--color-muted-text)]">
            No ongoing conditions recorded yet.
          </SurfaceCard>
        ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filteredConditions.map((c) => {
            const mem = getMember(c.memberId)
            return (
              <SurfaceCard key={c.id} className="p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="font-editorial text-[22px] leading-[28px] text-[var(--color-text)]">
                      {c.name}
                    </h3>
                    <p className="mt-0.5 text-[12px] text-[var(--color-text-secondary)]">
                      {mem ? (language === 'hi' ? mem.nameHi : mem.name) : ''} · Since {c.diagnosedYear} · {c.doctorName}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Badge tone={c.status === 'Managed' ? 'olive' : c.status === 'Active' ? 'neutral' : 'outline'}>
                      {c.status}
                    </Badge>
                    {onDeleteCondition && (
                      <button
                        type="button"
                        onClick={() => onDeleteCondition(c.id)}
                        aria-label={t.delete}
                        className="inline-flex h-7 w-7 items-center justify-center rounded-[6px] text-[var(--color-muted-text)] hover:bg-[var(--color-urgent-soft)] hover:text-[var(--color-urgent)] cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                <div className="mt-4 rounded-[8px] border border-[var(--color-border)] bg-[var(--color-background)] p-3.5 text-[13px]">
                  <div className="text-[12px] font-medium text-[var(--color-muted-text)]">{t.treatment}</div>
                  <div className="mt-1 leading-[20px] text-[var(--color-text)]">{c.currentTreatment}</div>
                </div>

                <div className="mt-3 flex items-center justify-between text-[12px] text-[var(--color-muted-text)]">
                  <span>Next review: {c.nextReview ? formatShortDate(c.nextReview, language) : '—'}</span>
                  {c.notes && <span className="truncate max-w-[55%]">{c.notes}</span>}
                </div>
              </SurfaceCard>
            )
          })}
        </div>
        )}
      </section>

      <Modal open={openAllergy} onClose={() => setOpenAllergy(false)} title={t.addAllergy}>
        <form onSubmit={submitAllergy} className="grid gap-4">
          <Field label="Family member">
            <Select value={algMem} onChange={(e) => setAlgMem(e.target.value)}>
              {members.map((m) => (
                <option key={m.id} value={m.id}>{language === 'hi' ? m.nameHi : m.name}</option>
              ))}
            </Select>
          </Field>
          <Field label="Allergen *">
            <Input required value={allergen} onChange={(e) => setAllergen(e.target.value)} placeholder="e.g. Penicillin, Peanuts" />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Type">
              <Select value={algType} onChange={(e) => setAlgType(e.target.value as Allergy['type'])}>
                <option value="Medicine">Medicine</option>
                <option value="Food">Food</option>
                <option value="Environmental">Environmental</option>
                <option value="Vaccine">Vaccine</option>
              </Select>
            </Field>
            <Field label={t.severity}>
              <Select value={severity} onChange={(e) => setSeverity(e.target.value as Allergy['severity'])}>
                <option value="Mild">Mild</option>
                <option value="Moderate">Moderate</option>
                <option value="Severe">Severe</option>
              </Select>
            </Field>
          </div>
          <Field label={t.reaction}>
            <Textarea value={reaction} onChange={(e) => setReaction(e.target.value)} placeholder="Describe symptoms and action needed..." />
          </Field>
          <div className="flex justify-end gap-2 border-t border-[var(--color-border)] pt-4">
            <Button variant="secondary" onClick={() => setOpenAllergy(false)}>{t.cancel}</Button>
            <Button variant="primary" type="submit">{t.save}</Button>
          </div>
        </form>
      </Modal>

      <Modal open={openCondition} onClose={() => setOpenCondition(false)} title={t.addCondition}>
        <form onSubmit={submitCondition} className="grid gap-4">
          <Field label="Family member">
            <Select value={conMem} onChange={(e) => setConMem(e.target.value)}>
              {members.map((m) => (
                <option key={m.id} value={m.id}>{language === 'hi' ? m.nameHi : m.name}</option>
              ))}
            </Select>
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Condition / Disease *">
              <Input required value={conName} onChange={(e) => setConName(e.target.value)} placeholder="e.g. Asthma, Hypertension" />
            </Field>
            <Field label="Status">
              <Select value={conStatus} onChange={(e) => setConStatus(e.target.value as Condition['status'])}>
                <option value="Active">Active</option>
                <option value="Managed">Managed</option>
                <option value="Monitoring">Monitoring</option>
                <option value="Resolved">Resolved</option>
              </Select>
            </Field>
          </div>
          <Field label={t.treatment}>
            <Textarea value={treatment} onChange={(e) => setTreatment(e.target.value)} placeholder="Current medicines, diet, therapy..." />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Supervising doctor">
              <Input value={doctorName} onChange={(e) => setDoctorName(e.target.value)} placeholder="Dr. ..." />
            </Field>
            <Field label="Next review date">
              <Input type="date" value={nextReview} onChange={(e) => setNextReview(e.target.value)} />
            </Field>
          </div>
          <Field label="Notes (optional)">
            <Textarea value={conNotes} onChange={(e) => setConNotes(e.target.value)} placeholder="Triggers, precautions, or clinician comments..." />
          </Field>
          <div className="flex justify-end gap-2 border-t border-[var(--color-border)] pt-4">
            <Button variant="secondary" onClick={() => setOpenCondition(false)}>{t.cancel}</Button>
            <Button variant="primary" type="submit">{t.save}</Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
