import { useRef } from 'react'
import { Camera, Trash2 } from 'lucide-react'
import { Button, Modal } from './ui/primitives'
import { MemberAvatar, readPhotoFileAsDataUrl } from './ui/MemberAvatar'
import type { FamilyMember, Language } from '../types/health'

interface MemberPhotoModalProps {
  member: FamilyMember | null
  language: Language
  onClose: () => void
  onUpdatePhoto: (memberId: string, photoUrl: string | undefined) => void
}

export function MemberPhotoModal({
  member,
  language,
  onClose,
  onUpdatePhoto,
}: MemberPhotoModalProps) {
  const fileRef = useRef<HTMLInputElement>(null)

  if (!member) return null

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    try {
      const dataUrl = await readPhotoFileAsDataUrl(file)
      onUpdatePhoto(member.id, dataUrl)
    } catch {
      // ignore invalid file
    }
    e.target.value = ''
  }

  return (
    <Modal
      open={Boolean(member)}
      onClose={onClose}
      title={language === 'hi' ? member.nameHi : member.name}
      subtitle={`${member.age} yrs · ${member.bloodGroup}${member.species ? ` · ${member.species}` : ''}`}
    >
      <div className="flex flex-col items-center gap-5 py-2 text-center">
        <MemberAvatar member={member} size="xl" className="h-24 w-24 text-[24px] rounded-[12px]" />
        <p className="max-w-[38ch] text-[13px] text-[var(--color-muted-text)]">
          Upload a clear photo for quick recognition on phone screens, senior care mode, and the emergency card. Stored locally in your browser.
        </p>

        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          onChange={handleFile}
          className="hidden"
        />

        <div className="flex flex-wrap items-center justify-center gap-2">
          <Button variant="primary" onClick={() => fileRef.current?.click()}>
            <Camera className="h-4 w-4" />
            {member.photoUrl ? 'Change photo' : 'Upload photo'}
          </Button>
          {member.photoUrl && (
            <Button
              variant="secondary"
              onClick={() => {
                onUpdatePhoto(member.id, undefined)
              }}
            >
              <Trash2 className="h-4 w-4" />
              Remove photo
            </Button>
          )}
        </div>
      </div>
    </Modal>
  )
}
