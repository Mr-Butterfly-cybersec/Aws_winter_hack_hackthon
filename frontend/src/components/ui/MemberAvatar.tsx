import { PawPrint } from 'lucide-react'
import { cn } from '../../lib/utils'
import type { FamilyMember } from '../../types/health'

export function MemberAvatar({
  member,
  size = 'sm',
  className,
}: {
  member: Pick<FamilyMember, 'name' | 'initials' | 'photoUrl' | 'relation'>
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl'
  className?: string
}) {
  const dims = {
    xs: 'h-5 w-5 aspect-square text-[10px] rounded-full',
    sm: 'h-7 w-7 aspect-square text-[11px] rounded-[10px]',
    md: 'h-9 w-9 aspect-square text-[12px] rounded-[13px]',
    lg: 'h-12 w-12 aspect-square text-[14px] rounded-[16px]',
    xl: 'h-16 w-16 aspect-square text-[18px] rounded-[20px]',
  }

  if (member.photoUrl) {
    return (
      <img
        src={member.photoUrl}
        alt={member.name}
        className={cn(
          'shrink-0 bg-[var(--color-control-bg)] object-cover',
          dims[size],
          className
        )}
      />
    )
  }

  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center justify-center bg-[var(--color-control-bg)] font-medium text-[var(--color-text)] select-none',
        dims[size],
        className
      )}
    >
      {member.relation === 'pet' ? (
        <PawPrint className={size === 'xs' ? 'h-3 w-3' : size === 'sm' ? 'h-3.5 w-3.5' : 'h-4 w-4'} strokeWidth={1.75} />
      ) : (
        member.initials
      )}
    </span>
  )
}

/**
 * Downscale uploaded images client-side so localStorage stays lean
 * and avatars load instantaneously across every view.
 */
export function readPhotoFileAsDataUrl(file: File, maxSize = 256): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(new Error('Could not read file'))
    reader.onload = () => {
      const img = new Image()
      img.onerror = () => resolve(String(reader.result))
      img.onload = () => {
        const scale = Math.min(1, maxSize / Math.max(img.width, img.height))
        const width = Math.max(1, Math.round(img.width * scale))
        const height = Math.max(1, Math.round(img.height * scale))
        const canvas = document.createElement('canvas')
        canvas.width = width
        canvas.height = height
        const ctx = canvas.getContext('2d')
        if (!ctx) {
          resolve(String(reader.result))
          return
        }
        ctx.drawImage(img, 0, 0, width, height)
        resolve(canvas.toDataURL('image/jpeg', 0.85))
      }
      img.src = String(reader.result)
    }
    reader.readAsDataURL(file)
  })
}
