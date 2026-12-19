import * as React from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import { cn } from '../../lib/utils'

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'urgent'
  size?: 'default' | 'sm' | 'lg'
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'primary', size = 'default', type = 'button', ...props }, ref) => {
    const base =
      'g2-control inline-flex items-center justify-center gap-2 whitespace-nowrap font-medium transition-all duration-200 disabled:opacity-50 disabled:pointer-events-none cursor-pointer'

    const variants: Record<NonNullable<ButtonProps['variant']>, string> = {
      primary:
        'bg-[var(--color-accent)] text-[var(--color-on-accent)] shadow-[var(--shadow-control)] hover:opacity-90 border border-transparent',
      secondary:
        'bg-[var(--color-control-bg)] text-[var(--color-text)] border border-[var(--color-border)] hover:bg-[var(--color-control-hover)]',
      ghost:
        'bg-transparent text-[var(--color-muted-text)] border border-transparent hover:bg-[var(--color-control-bg)] hover:text-[var(--color-text)]',
      urgent:
        'bg-[var(--color-urgent)] text-[#FFFFFF] shadow-[var(--shadow-control)] hover:opacity-90 border border-transparent',
    }

    const sizes: Record<NonNullable<ButtonProps['size']>, string> = {
      sm: 'h-8 px-[14px] text-[13px] leading-[18px]',
      default:
        variant === 'primary'
          ? 'h-[36px] px-[16px] text-[14px] leading-[20px]'
          : 'h-[38px] px-[16px] text-[14px] leading-[20px]',
      lg: 'h-[44px] px-5 text-[15px] leading-[22px]',
    }

    return (
      <button
        ref={ref}
        type={type}
        className={cn(base, variants[variant], sizes[size], className)}
        {...props}
      />
    )
  }
)
Button.displayName = 'Button'

export const Input = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(({ className, ...props }, ref) => (
  <input
    ref={ref}
    className={cn(
      'g2-control h-[40px] w-full border border-[var(--color-border)] bg-[var(--color-control-bg)] px-3.5 text-[14px] text-[var(--color-text)] placeholder:text-[var(--color-text-secondary)] transition-colors focus:bg-[var(--color-surface-solid)] focus:outline-none',
      className
    )}
    {...props}
  />
))
Input.displayName = 'Input'

export const Select = React.forwardRef<
  HTMLSelectElement,
  React.SelectHTMLAttributes<HTMLSelectElement>
>(({ className, children, ...props }, ref) => (
  <select
    ref={ref}
    className={cn(
      'g2-control h-[40px] w-full border border-[var(--color-border)] bg-[var(--color-control-bg)] px-3.5 text-[14px] text-[var(--color-text)] transition-colors focus:bg-[var(--color-surface-solid)] focus:outline-none',
      className
    )}
    {...props}
  >
    {children}
  </select>
))
Select.displayName = 'Select'

export const Textarea = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement>
>(({ className, ...props }, ref) => (
  <textarea
    ref={ref}
    className={cn(
      'g2-control min-h-[88px] w-full border border-[var(--color-border)] bg-[var(--color-control-bg)] px-3.5 py-2.5 text-[14px] text-[var(--color-text)] placeholder:text-[var(--color-text-secondary)] transition-colors focus:bg-[var(--color-surface-solid)] focus:outline-none',
      className
    )}
    {...props}
  />
))
Textarea.displayName = 'Textarea'

export function SurfaceCard({
  className,
  children,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        'g2-card min-w-0 bg-[var(--color-surface)] transition-shadow duration-200',
        className
      )}
      {...props}
    >
      {children}
    </div>
  )
}

export function Badge({
  className,
  tone = 'neutral',
  children,
}: {
  className?: string
  tone?: 'neutral' | 'olive' | 'urgent' | 'outline'
  children: React.ReactNode
}) {
  const tones = {
    neutral: 'bg-[var(--color-control-bg)] text-[var(--color-text)] border border-[var(--color-border)]',
    olive: 'bg-[var(--color-olive-soft)] text-[var(--color-olive-muted)] border border-[var(--color-border)]',
    urgent: 'bg-[var(--color-urgent-soft)] text-[var(--color-urgent)] border border-[var(--color-border)]',
    outline: 'bg-[var(--color-control-bg)] text-[var(--color-muted-text)] border border-[var(--color-border)]',
  }
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[12px] leading-[16px] font-medium whitespace-nowrap',
        tones[tone],
        className
      )}
    >
      {children}
    </span>
  )
}

export function Field({
  label,
  children,
  className,
}: {
  label: string
  children: React.ReactNode
  className?: string
}) {
  return (
    <label className={cn('grid gap-1.5', className)}>
      <span className="text-[12px] font-medium text-[var(--color-muted-text)]">{label}</span>
      {children}
    </label>
  )
}

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  children,
  wide = false,
}: {
  open: boolean
  onClose: () => void
  title: string
  subtitle?: string
  children: React.ReactNode
  wide?: boolean
}) {
  React.useEffect(() => {
    if (!open) return
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = prevOverflow
      window.removeEventListener('keydown', onKey)
    }
  }, [open, onClose])

  if (!open) return null

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 backdrop-blur-[6px] p-3 sm:p-4"
      style={{ position: 'fixed', top: 0, right: 0, bottom: 0, left: 0, zIndex: 9999 }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-title"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div
        className={cn(
          'g2-modal panel-enter w-full overflow-y-auto p-5 sm:p-6',
          wide ? 'max-w-2xl' : 'max-w-lg'
        )}
        style={{ maxHeight: '90dvh' }}
      >
        <div className="mb-5 flex items-start justify-between gap-4 border-b border-[var(--color-border)] pb-4">
          <div className="min-w-0">
            <h2 id="modal-title" className="font-editorial text-[24px] leading-[29px] sm:text-[26px] sm:leading-[31px] text-[var(--color-text)]">
              {title}
            </h2>
            {subtitle && (
              <p className="mt-1 text-[13.5px] sm:text-[14px] text-[var(--color-muted-text)]">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="g2-control inline-flex h-8 w-8 shrink-0 items-center justify-center bg-[var(--color-control-bg)] text-[var(--color-muted-text)] hover:bg-[var(--color-control-hover)] hover:text-[var(--color-text)] cursor-pointer transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        {children}
      </div>
    </div>,
    document.body
  )
}
