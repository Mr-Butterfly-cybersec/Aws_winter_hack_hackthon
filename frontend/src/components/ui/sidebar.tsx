import * as React from 'react'
import { PanelLeft, X } from 'lucide-react'
import { cn } from '../../lib/utils'

interface SidebarContextValue {
  collapsed: boolean
  setCollapsed: React.Dispatch<React.SetStateAction<boolean>>
  toggleCollapsed: () => void
  mobileOpen: boolean
  setMobileOpen: React.Dispatch<React.SetStateAction<boolean>>
}

const SidebarContext = React.createContext<SidebarContextValue | null>(null)

export function useSidebar() {
  const ctx = React.useContext(SidebarContext)
  if (!ctx) throw new Error('useSidebar must be used within <SidebarProvider />')
  return ctx
}

export function SidebarProvider({
  children,
  defaultCollapsed = false,
}: {
  children: React.ReactNode
  defaultCollapsed?: boolean
}) {
  const [collapsed, setCollapsed] = React.useState(defaultCollapsed)
  const [mobileOpen, setMobileOpen] = React.useState(false)

  const toggleCollapsed = React.useCallback(() => {
    setCollapsed((prev) => !prev)
  }, [])

  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'b') {
        e.preventDefault()
        if (window.innerWidth < 1024) {
          setMobileOpen((prev) => !prev)
        } else {
          toggleCollapsed()
        }
      }
      if (e.key === 'Escape') {
        setMobileOpen(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [toggleCollapsed])

  React.useEffect(() => {
    if (!mobileOpen) return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = prev
    }
  }, [mobileOpen])

  return (
    <SidebarContext.Provider
      value={{ collapsed, setCollapsed, toggleCollapsed, mobileOpen, setMobileOpen }}
    >
      <div className="flex min-h-screen w-full overflow-x-clip bg-[var(--color-background)] text-[var(--color-text)]">
        {children}
      </div>
    </SidebarContext.Provider>
  )
}

export function Sidebar({
  className,
  children,
}: {
  className?: string
  children: React.ReactNode
}) {
  const { collapsed, mobileOpen, setMobileOpen } = useSidebar()

  return (
    <>
      {/* Desktop Collapsible Floating Sidebar */}
      <aside
        data-collapsed={collapsed ? 'true' : 'false'}
        className={cn(
          'g2-sidebar hidden lg:flex lg:flex-col shrink-0 self-start sticky top-3 my-3 ml-3 h-[calc(100dvh-24px)] overflow-hidden transition-[width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] z-20',
          collapsed ? 'w-[68px]' : 'w-[252px]',
          className
        )}
      >
        {children}
      </aside>

      {/* Mobile Slide-Over Drawer */}
      <div
        className={cn(
          'fixed inset-0 z-50 lg:hidden transition-[visibility] duration-300',
          mobileOpen ? 'visible pointer-events-auto' : 'invisible pointer-events-none'
        )}
        aria-hidden={!mobileOpen}
      >
        {/* Backdrop */}
        <div
          onClick={() => setMobileOpen(false)}
          className={cn(
            'absolute inset-0 bg-black/35 backdrop-blur-[5px] transition-opacity duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]',
            mobileOpen ? 'opacity-100' : 'opacity-0'
          )}
        />
        {/* Drawer Sheet */}
        <aside
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
          className={cn(
            'g2-sidebar relative m-2.5 flex h-[calc(100%-20px)] w-[min(300px,84vw)] flex-col transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]',
            mobileOpen ? 'translate-x-0' : '-translate-x-[calc(100%+20px)]'
          )}
        >
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label="Close navigation"
            className="g2-control absolute right-3 top-3.5 z-10 inline-flex h-8 w-8 items-center justify-center bg-[var(--color-control-bg)] text-[var(--color-muted-text)] hover:text-[var(--color-text)] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
          {children}
        </aside>
      </div>
    </>
  )
}

export function SidebarHeader({
  className,
  children,
}: {
  className?: string
  children: React.ReactNode
}) {
  return (
    <div
      className={cn(
        'flex shrink-0 items-center border-b border-[var(--color-border)] px-3.5 h-[60px]',
        className
      )}
    >
      {children}
    </div>
  )
}

export function SidebarContent({
  className,
  children,
}: {
  className?: string
  children: React.ReactNode
}) {
  return (
    <div className={cn('flex-1 overflow-y-auto overflow-x-hidden px-2.5 py-3', className)}>
      {children}
    </div>
  )
}

export function SidebarFooter({
  className,
  children,
}: {
  className?: string
  children: React.ReactNode
}) {
  return (
    <div className={cn('shrink-0 border-t border-[var(--color-border)] p-2.5', className)}>
      {children}
    </div>
  )
}

export function SidebarGroup({
  label,
  className,
  children,
}: {
  label?: string
  className?: string
  children: React.ReactNode
}) {
  const { collapsed } = useSidebar()
  return (
    <div className={cn('mb-4 last:mb-0', className)}>
      {label && (
        <div
          className={cn(
            'px-2.5 pb-1.5 text-[11px] font-medium text-[var(--color-text-secondary)] transition-opacity duration-200 whitespace-nowrap overflow-hidden',
            collapsed ? 'lg:opacity-0 lg:h-0 lg:pb-0' : 'opacity-100'
          )}
        >
          {label}
        </div>
      )}
      <div className="grid gap-0.5">{children}</div>
    </div>
  )
}

export function SidebarMenuButton({
  active = false,
  icon,
  label,
  trailing,
  onClick,
  title,
  className,
}: {
  active?: boolean
  icon: React.ReactNode
  label: string
  trailing?: React.ReactNode
  onClick: () => void
  title?: string
  className?: string
}) {
  const { collapsed, setMobileOpen } = useSidebar()

  const handleClick = () => {
    onClick()
    if (window.innerWidth < 1024) {
      setMobileOpen(false)
    }
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      title={title || label}
      aria-current={active ? 'page' : undefined}
      className={cn(
        'g2-control group flex h-[38px] w-full items-center gap-2.5 px-2.5 text-left text-[13.5px] transition-all duration-200 cursor-pointer overflow-hidden whitespace-nowrap',
        active
          ? 'bg-[var(--color-accent)] text-[var(--color-on-accent)] font-semibold shadow-[var(--shadow-control)]'
          : 'bg-transparent font-medium text-[var(--color-muted-text)] hover:bg-[var(--color-control-bg)] hover:text-[var(--color-text)]',
        collapsed && 'lg:justify-center lg:px-0',
        className
      )}
    >
      <span
        className={cn(
          'flex h-5 w-5 shrink-0 items-center justify-center',
          active ? '[&_svg]:stroke-[2.3]' : '[&_svg]:stroke-[2]'
        )}
      >
        {icon}
      </span>
      <span
        className={cn(
          'flex-1 truncate transition-opacity duration-200',
          collapsed && 'lg:hidden'
        )}
      >
        {label}
      </span>
      {trailing && !collapsed && (
        <span className="shrink-0 text-[11px] tabular-nums text-[var(--color-text-secondary)]">
          {trailing}
        </span>
      )}
    </button>
  )
}

export function SidebarTrigger({ className }: { className?: string }) {
  const { toggleCollapsed, setMobileOpen } = useSidebar()

  return (
    <button
      type="button"
      aria-label="Toggle sidebar"
      onClick={() => {
        if (window.innerWidth < 1024) {
          setMobileOpen((prev) => !prev)
        } else {
          toggleCollapsed()
        }
      }}
      className={cn(
        'g2-control inline-flex h-9 w-9 shrink-0 items-center justify-center bg-[var(--color-control-bg)] text-[var(--color-muted-text)] hover:bg-[var(--color-control-hover)] hover:text-[var(--color-text)] cursor-pointer transition-colors',
        className
      )}
    >
      <PanelLeft className="h-4 w-4" strokeWidth={1.75} />
    </button>
  )
}

export function SidebarInset({
  className,
  children,
}: {
  className?: string
  children: React.ReactNode
}) {
  return <div className={cn('flex min-w-0 flex-1 flex-col', className)}>{children}</div>
}
