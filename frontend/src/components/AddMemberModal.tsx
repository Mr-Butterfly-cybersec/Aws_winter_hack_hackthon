import { useRef, useState } from 'react'
import { Camera, Trash2 } from 'lucide-react'
import { Button, Field, Input, Modal, Select, Textarea } from './ui/primitives'
import { MemberAvatar, readPhotoFileAsDataUrl } from './ui/MemberAvatar'
import type { FamilyMember, MemberRelation } from '../types/health'
import { uid } from '../lib/utils'

interface AddMemberModalProps {
  open: boolean
  onClose: () => void
  t: Record<string, string>
  onAdd: (member: FamilyMember) => void
}

export function AddMemberModal({ open, onClose, t, onAdd }: AddMemberModalProps) {
  const fileRef = useRef<HTMLInputElement>(null)
  const [name, setName] = useState('')
  const [nameHi, setNameHi] = useState('')
  const [relation, setRelation] = useState<MemberRelation>('mom')
  const [age, setAge] = useState('55')
  const [sex, setSex] = useState<'female' | 'male' | 'other'>('female')
  const [bloodGroup, setBloodGroup] = useState('O+')
  const [weightKg, setWeightKg] = useState('62')
  const [species, setSpecies] = useState('')
  const [phone, setPhone] = useState('')
  const [emergencyContact, setEmergencyContact] = useState('')
  const [emergencyPhone, setEmergencyPhone] = useState('')
  const [primaryDoctor, setPrimaryDoctor] = useState('')
  const [isSenior, setIsSenior] = useState(false)
  const [criticalCare, setCriticalCare] = useState(false)
  const [womensTracking, setWomensTracking] = useState(false)
  const [notes, setNotes] = useState('')
  const [photoUrl, setPhotoUrl] = useState<string | undefined>(undefined)

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    try {
      const dataUrl = await readPhotoFileAsDataUrl(file)
      setPhotoUrl(dataUrl)
    } catch {
      // ignore invalid file
    }
    e.target.value = ''
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return

    const parts = name.trim().split(/\s+/)
    const initials =
      parts.length >= 2
        ? `${parts[0][0]}${parts[1][0]}`.toUpperCase()
        : name.trim().slice(0, 2).toUpperCase()

    const numericAge = Number(age) || 30
    const seniorFlag = isSenior || (relation !== 'pet' && numericAge >= 60)

    onAdd({
      id: uid('mem'),
      name: name.trim(),
      nameHi: nameHi.trim() || name.trim(),
      relation,
      age: numericAge,
      sex,
      bloodGroup: bloodGroup.trim() || 'Unknown',
      species: relation === 'pet' ? species.trim() || 'Dog' : undefined,
      weightKg: Number(weightKg) || 60,
      priority: seniorFlag || criticalCare,
      isSenior: seniorFlag,
      criticalCare,
      womensTracking: relation !== 'pet' && sex === 'female' && womensTracking,
      phone: phone.trim(),
      emergencyContact: emergencyContact.trim() || 'Household caregiver',
      emergencyPhone: emergencyPhone.trim(),
      primaryDoctor: primaryDoctor.trim() || 'Family Physician',
      notes: notes.trim() || undefined,
      initials,
      photoUrl,
    })

    setName('')
    setNameHi('')
    setPhone('')
    setEmergencyContact('')
    setEmergencyPhone('')
    setPrimaryDoctor('')
    setCriticalCare(false)
    setIsSenior(false)
    setWomensTracking(false)
    setNotes('')
    setPhotoUrl(undefined)
    onClose()
  }

  const previewInitials = name.trim()
    ? name
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((p) => p[0])
        .join('')
        .toUpperCase()
    : 'FM'

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t.addMember}
      subtitle="Add parents, siblings, children, grandparents, or a household pet."
      wide
    >
      <form onSubmit={handleSubmit} className="grid gap-4">
        {/* Photo upload row */}
        <div className="flex flex-wrap items-center gap-4 rounded-[8px] border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
          <MemberAvatar
            member={{ name: name || 'New member', initials: previewInitials, photoUrl, relation }}
            size="xl"
          />
          <div className="min-w-0 flex-1">
            <p className="text-[14px] font-medium text-[var(--color-text)]">Member photo</p>
            <p className="mt-0.5 text-[12px] text-[var(--color-muted-text)]">
              Optional portrait for quick recognition in the family dashboard.
            </p>
            <div className="mt-2.5 flex flex-wrap gap-2">
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                onChange={handlePhotoChange}
                className="hidden"
              />
              <Button variant="secondary" size="sm" onClick={() => fileRef.current?.click()}>
                <Camera className="h-3.5 w-3.5" />
                {photoUrl ? 'Change photo' : 'Upload photo'}
              </Button>
              {photoUrl && (
                <Button variant="ghost" size="sm" onClick={() => setPhotoUrl(undefined)}>
                  <Trash2 className="h-3.5 w-3.5" />
                  Remove
                </Button>
              )}
            </div>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Full name *">
            <Input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Sunita Verma or Coco"
            />
          </Field>
          <Field label="Name in Hindi (optional)">
            <Input
              value={nameHi}
              onChange={(e) => setNameHi(e.target.value)}
              placeholder="जैसे: सुनीता वर्मा"
            />
          </Field>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Relationship">
            <Select
              value={relation}
              onChange={(e) => {
                const r = e.target.value as MemberRelation
                setRelation(r)
                if (r === 'mom' || r === 'sister' || r === 'spouse') setSex('female')
                if (r === 'dad' || r === 'brother') setSex('male')
                if (r === 'grandparent') setIsSenior(true)
              }}
            >
              <option value="mom">Mom</option>
              <option value="dad">Dad</option>
              <option value="sister">Sister</option>
              <option value="brother">Brother</option>
              <option value="grandparent">Grandparent</option>
              <option value="spouse">Spouse</option>
              <option value="child">Child</option>
              <option value="self">Self</option>
              <option value="pet">Pet (Dog / Cat)</option>
            </Select>
          </Field>
          <Field label="Age (years)">
            <Input type="number" min="0" max="120" value={age} onChange={(e) => setAge(e.target.value)} />
          </Field>
          <Field label="Blood group">
            <Input value={bloodGroup} onChange={(e) => setBloodGroup(e.target.value)} placeholder="O+, B+, DEA 1.1+" />
          </Field>
        </div>

        {relation === 'pet' && (
          <Field label="Species / Breed">
            <Input value={species} onChange={(e) => setSpecies(e.target.value)} placeholder="e.g. Golden Retriever" />
          </Field>
        )}

        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Gender / Sex">
            <Select value={sex} onChange={(e) => setSex(e.target.value as 'female' | 'male' | 'other')}>
              <option value="female">Female</option>
              <option value="male">Male</option>
              <option value="other">Other</option>
            </Select>
          </Field>
          <Field label="Weight (kg)">
            <Input type="number" step="0.1" value={weightKg} onChange={(e) => setWeightKg(e.target.value)} />
          </Field>
          <Field label="Phone number">
            <Input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+91 ..." />
          </Field>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Primary doctor / vet">
            <Input value={primaryDoctor} onChange={(e) => setPrimaryDoctor(e.target.value)} placeholder="Dr. ..." />
          </Field>
          <Field label="Emergency contact">
            <Input
              value={emergencyContact}
              onChange={(e) => setEmergencyContact(e.target.value)}
              placeholder="Name & relationship"
            />
          </Field>
        </div>

        <Field label="Emergency phone">
          <Input
            value={emergencyPhone}
            onChange={(e) => setEmergencyPhone(e.target.value)}
            placeholder="+91 98100 41200"
          />
        </Field>

        {relation !== 'pet' && (
          <div className="flex flex-wrap gap-5 rounded-[8px] border border-[var(--color-border)] bg-[var(--color-surface)] p-3.5">
            <label className="flex cursor-pointer items-center gap-2 text-[14px] text-[var(--color-text)]">
              <input
                type="checkbox"
                checked={isSenior}
                onChange={(e) => setIsSenior(e.target.checked)}
                className="h-4 w-4 accent-[var(--color-accent)]"
              />
              <span>Senior priority care</span>
            </label>
            <label className="flex cursor-pointer items-center gap-2 text-[14px] text-[var(--color-text)]">
              <input
                type="checkbox"
                checked={criticalCare}
                onChange={(e) => setCriticalCare(e.target.checked)}
                className="h-4 w-4 accent-[var(--color-urgent)]"
              />
              <span>Critical Care monitoring</span>
            </label>
            {sex === 'female' && (
              <label className="flex cursor-pointer items-center gap-2 text-[14px] text-[var(--color-text)]">
                <input
                  type="checkbox"
                  checked={womensTracking}
                  onChange={(e) => setWomensTracking(e.target.checked)}
                  className="h-4 w-4 accent-[var(--color-accent)]"
                />
                <span>Women’s cycle tracking</span>
              </label>
            )}
          </div>
        )}

        <Field label="Notes (optional)">
          <Textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Special routines, mobility notes, or vaccination reminders..."
          />
        </Field>

        <div className="flex justify-end gap-2 border-t border-[var(--color-border)] pt-4">
          <Button variant="secondary" type="button" onClick={onClose}>
            {t.cancel}
          </Button>
          <Button variant="primary" type="submit">
            {t.save}
          </Button>
        </div>
      </form>
    </Modal>
  )
}
