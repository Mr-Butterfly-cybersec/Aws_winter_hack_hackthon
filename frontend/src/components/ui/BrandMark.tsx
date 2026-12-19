import { cn } from '../../lib/utils'
import type { Language } from '../../types/health'

export function BrandLogoIcon({
  className,
  size = 34,
}: {
  className?: string
  size?: number
}) {
  return (
    <span
      className={cn('relative inline-flex shrink-0 items-center justify-center', className)}
      style={{ width: size, height: size }}
    >
      <img
        src="/logo-light.png?v=2"
        alt="Ashwini Kumar Shivir emblem"
        className="logo-for-light h-full w-full object-contain select-none"
        draggable={false}
      />
      <img
        src="/logo-dark.png?v=2"
        alt="Ashwini Kumar Shivir emblem"
        className="logo-for-dark h-full w-full object-contain select-none"
        draggable={false}
      />
    </span>
  )
}

export function BrandMark({
  language = 'en',
  compact = false,
  hideText = false,
  className,
}: {
  language?: Language
  compact?: boolean
  hideText?: boolean
  className?: string
}) {
  const isHi = language === 'hi'
  return (
    <span className={cn('inline-flex items-center gap-2.5 min-w-0', className)}>
      <BrandLogoIcon size={compact ? 38 : 48} />
      {!hideText && (
        <span className="flex flex-col leading-none min-w-0">
          <span
            className={cn(
              'font-brand truncate text-[var(--color-text)] uppercase',
              compact ? 'text-[13px] tracking-[0.05em]' : 'text-[15px] tracking-[0.06em]'
            )}
          >
            {isHi ? 'अश्विनी कुमार' : 'Ashwini Kumar'}
          </span>
          <span
            className={cn(
              'font-brand-sub mt-[3px] truncate text-[var(--color-muted-text)] uppercase',
              compact ? 'text-[8.5px]' : 'text-[9.5px]'
            )}
          >
            {isHi ? 'शिविर · ASH' : 'Shivir · ASH'}
          </span>
        </span>
      )}
    </span>
  )
}
