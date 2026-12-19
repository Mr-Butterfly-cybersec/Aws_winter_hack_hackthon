import * as React from 'react'
import { motion, type TargetAndTransition, type Transition } from 'motion/react'
import { Button } from './primitives'
import { cn } from '../../lib/utils'

export type GlowMode =
  | 'rotate'
  | 'pulse'
  | 'breathe'
  | 'colorShift'
  | 'flowHorizontal'
  | 'static'

export type GlowBlur =
  | number
  | 'softest'
  | 'soft'
  | 'medium'
  | 'strong'
  | 'stronger'
  | 'strongest'
  | 'none'

const BLUR_PRESETS: Record<string, string> = {
  softest: 'blur-xs',
  soft: 'blur-sm',
  medium: 'blur-md',
  strong: 'blur-lg',
  stronger: 'blur-xl',
  strongest: 'blur-2xl',
  none: 'blur-none',
}

function blurStyle(blur: GlowBlur): { className: string; style?: React.CSSProperties } {
  if (typeof blur === 'number') {
    return { className: '', style: { filter: `blur(${blur}px)` } }
  }
  return { className: BLUR_PRESETS[blur] ?? 'blur-md' }
}

export const WINTER_BLUE_COLORS = [
  '#00A3EF',
  '#38BDF8',
  '#BAE6FD',
  '#2563EB',
  '#0EA5E9',
  '#00A3EF',
]

export interface GlowEffectLayerProps {
  colors?: string[]
  mode?: GlowMode
  blur?: GlowBlur
  scale?: number
  duration?: number
  transition?: Transition
  className?: string
}

export function GlowEffectLayer({
  colors = WINTER_BLUE_COLORS,
  mode = 'rotate',
  blur = 'soft',
  scale = 1,
  duration = 5,
  transition,
  className,
}: GlowEffectLayerProps) {
  const base: Transition = { repeat: Infinity, duration, ease: 'linear' }
  const b = blurStyle(blur)

  const animations: Record<GlowMode, TargetAndTransition> = {
    rotate: {
      background: [
        `conic-gradient(from 0deg at 50% 50%, ${colors.join(', ')})`,
        `conic-gradient(from 360deg at 50% 50%, ${colors.join(', ')})`,
      ],
      transition: transition ?? base,
    },
    pulse: {
      background: colors.map(
        (c) => `radial-gradient(circle at 50% 50%, ${c} 0%, transparent 100%)`
      ),
      scale: [scale, scale * 1.1, scale],
      opacity: [0.5, 0.85, 0.5],
      transition: transition ?? { ...base, repeatType: 'mirror' },
    },
    breathe: {
      background: colors.map(
        (c) => `radial-gradient(circle at 50% 50%, ${c} 0%, transparent 100%)`
      ),
      scale: [scale, scale * 1.05, scale],
      transition: transition ?? { ...base, repeatType: 'mirror' },
    },
    colorShift: {
      background: colors.map((c, i) => {
        const next = colors[(i + 1) % colors.length]
        return `conic-gradient(from 0deg at 50% 50%, ${c} 0%, ${next} 50%, ${c} 100%)`
      }),
      transition: transition ?? { ...base, repeatType: 'mirror' },
    },
    flowHorizontal: {
      background: colors.map((c, i) => {
        const next = colors[(i + 1) % colors.length]
        return `linear-gradient(to right, ${c}, ${next})`
      }),
      transition: transition ?? { ...base, repeatType: 'mirror' },
    },
    static: {
      background: `linear-gradient(to right, ${colors.join(', ')})`,
    },
  }

  return (
    <motion.div
      aria-hidden="true"
      animate={animations[mode]}
      style={
        {
          '--scale': scale,
          willChange: 'transform',
          ...b.style,
        } as React.CSSProperties
      }
      className={cn(
        'pointer-events-none absolute inset-0 h-full w-full',
        'scale-[var(--scale)] transform-gpu',
        b.className,
        className
      )}
    />
  )
}

export interface GlowFrameProps {
  children: React.ReactNode
  colors?: string[]
  mode?: GlowMode
  blur?: GlowBlur
  duration?: number
  glowScale?: number
  borderWidth?: number
  className?: string
  innerClassName?: string
}

/**
 * Wraps any button/pill (e.g. SidebarMenuButton) in a crisp animated blue border glow.
 */
export function GlowFrame({
  children,
  colors = WINTER_BLUE_COLORS,
  mode = 'rotate',
  blur = 'soft',
  duration = 4.5,
  glowScale = 1,
  borderWidth = 1.5,
  className,
  innerClassName,
}: GlowFrameProps) {
  return (
    <motion.div
      className={cn('relative w-full rounded-[15px]', className)}
      whileHover="hovered"
      initial="idle"
      style={{ padding: `${borderWidth}px` }}
    >
      {/* Outer soft halo */}
      <motion.div
        className="pointer-events-none absolute inset-0 overflow-hidden rounded-[15px] opacity-55"
        variants={{
          idle: { scale: glowScale, opacity: 0.45 },
          hovered: { scale: glowScale * 1.03, opacity: 0.8 },
        }}
        transition={{ type: 'spring', stiffness: 280, damping: 22 }}
      >
        <GlowEffectLayer
          colors={colors}
          mode={mode}
          blur={blur}
          duration={duration}
          scale={1.08}
        />
      </motion.div>

      {/* Crisp rotating gradient border ring */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-[15px]">
        <GlowEffectLayer
          colors={colors}
          mode={mode}
          blur="none"
          duration={duration}
          scale={1.15}
        />
      </div>

      {/* Foreground control container */}
      <div className={cn('relative z-10 w-full rounded-[13.5px]', innerClassName)}>
        {children}
      </div>
    </motion.div>
  )
}

export interface GlowButtonProps extends React.ComponentProps<typeof Button> {
  mode?: GlowMode
  colors?: string[]
  blur?: GlowBlur
  duration?: number
  glowScale?: number
  wrapperClassName?: string
}

export function GlowButton({
  mode = 'rotate',
  colors = WINTER_BLUE_COLORS,
  blur = 'strong',
  duration = 5,
  glowScale = 1,
  children,
  className,
  wrapperClassName,
  disabled,
  variant,
  size,
  ...props
}: GlowButtonProps) {
  return (
    <motion.div
      className={cn(
        'relative inline-flex',
        disabled && 'pointer-events-none opacity-50',
        wrapperClassName
      )}
      whileHover="hovered"
      initial="idle"
    >
      <motion.div
        className="absolute inset-0 overflow-hidden rounded-[14px]"
        variants={{
          idle: { scale: glowScale },
          hovered: { scale: glowScale * 1.05 },
        }}
        transition={{
          type: 'spring',
          stiffness: 300,
          damping: 20,
        }}
      >
        <GlowEffectLayer
          colors={colors}
          mode={mode}
          blur={blur}
          duration={duration}
          scale={1}
        />
      </motion.div>
      <Button
        variant={variant}
        size={size}
        disabled={disabled}
        className={cn('relative', className)}
        {...props}
      >
        {children}
      </Button>
    </motion.div>
  )
}

export default GlowButton
