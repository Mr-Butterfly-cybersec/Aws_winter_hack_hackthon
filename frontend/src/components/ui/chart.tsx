import * as React from 'react'
import * as RechartsPrimitive from 'recharts'
import { cn } from '../../lib/utils'

export type ChartConfig = {
  [k in string]: {
    label?: React.ReactNode
    icon?: React.ComponentType
    color?: string
    unit?: string
  }
}

type ChartContextProps = {
  config: ChartConfig
}

const ChartContext = React.createContext<ChartContextProps | null>(null)

function useChart() {
  const context = React.useContext(ChartContext)
  if (!context) {
    throw new Error('useChart must be used within a <ChartContainer />')
  }
  return context
}

const ChartStyle = ({ id, config }: { id: string; config: ChartConfig }) => {
  const colorConfig = Object.entries(config).filter(([, cfg]) => cfg.color)
  if (!colorConfig.length) return null

  return (
    <style
      dangerouslySetInnerHTML={{
        __html: `[data-chart="${id}"] {\n${colorConfig
          .map(([key, itemConfig]) => `  --color-${key}: ${itemConfig.color};`)
          .join('\n')}\n}`,
      }}
    />
  )
}

export const ChartContainer = React.forwardRef<
  HTMLDivElement,
  React.ComponentProps<'div'> & {
    config: ChartConfig
    children: React.ComponentProps<typeof RechartsPrimitive.ResponsiveContainer>['children']
  }
>(({ id, className, children, config, ...props }, ref) => {
  const uniqueId = React.useId()
  const chartId = `chart-${id || uniqueId.replace(/:/g, '')}`

  return (
    <ChartContext.Provider value={{ config }}>
      <div
        data-chart={chartId}
        ref={ref}
        className={cn(
          'flex w-full min-w-0 max-w-full justify-center overflow-visible text-xs [&_.recharts-cartesian-axis-tick_text]:fill-[var(--color-muted-text)] [&_.recharts-cartesian-grid_line]:stroke-[var(--chart-grid)] [&_.recharts-curve.recharts-tooltip-cursor]:stroke-[var(--color-border-strong)] [&_.recharts-layer]:outline-none [&_.recharts-surface]:outline-none',
          className
        )}
        {...props}
      >
        <ChartStyle id={chartId} config={config} />
        <RechartsPrimitive.ResponsiveContainer width="100%" height="100%">
          {children}
        </RechartsPrimitive.ResponsiveContainer>
      </div>
    </ChartContext.Provider>
  )
})
ChartContainer.displayName = 'ChartContainer'

export const ChartTooltip = RechartsPrimitive.Tooltip

interface TooltipPayloadItem {
  name?: string
  dataKey?: string | number
  value?: number | string
  color?: string
  payload?: Record<string, unknown>
}

export const ChartTooltipContent = React.forwardRef<
  HTMLDivElement,
  {
    active?: boolean
    payload?: TooltipPayloadItem[]
    label?: string
    className?: string
    hideLabel?: boolean
    indicator?: 'dot' | 'line'
    unit?: string
  }
>(({ active, payload, label, className, hideLabel = false, indicator = 'dot', unit }, ref) => {
  const { config } = useChart()

  if (!active || !payload?.length) return null

  return (
    <div
      ref={ref}
      className={cn(
        'g2-control min-w-[152px] bg-[var(--color-surface-elevated)] px-3.5 py-2.5 text-xs text-[var(--color-text)] shadow-[var(--shadow-modal)] backdrop-blur-md',
        className
      )}
    >
      {!hideLabel && label && (
        <div className="mb-1.5 border-b border-[var(--color-border)] pb-1 font-medium text-[var(--color-text)]">
          {label}
        </div>
      )}
      <div className="grid gap-1">
        {payload.map((item, idx) => {
          const key = String(item.dataKey || item.name || idx)
          const cfg = config[key]
          const color = item.color || cfg?.color || 'var(--color-text)'
          return (
            <div key={key} className="flex items-center justify-between gap-4">
              <span className="flex items-center gap-2 text-[var(--color-muted-text)]">
                <span
                  className={cn(
                    'shrink-0',
                    indicator === 'dot' ? 'h-2 w-2 rounded-full' : 'h-2.5 w-[2px]'
                  )}
                  style={{ backgroundColor: color }}
                />
                {cfg?.label || item.name}
              </span>
              <span className="font-medium tabular-nums text-[var(--color-text)]">
                {item.value}
                {cfg?.unit ? ` ${cfg.unit}` : unit ? ` ${unit}` : ''}
              </span>
            </div>
          )
        })}
      </div>
    </div>
  )
})
ChartTooltipContent.displayName = 'ChartTooltipContent'

export const ChartLegend = RechartsPrimitive.Legend

export function ChartLegendContent({
  payload,
  className,
}: {
  payload?: Array<{ value?: string; dataKey?: string; color?: string }>
  className?: string
}) {
  const { config } = useChart()
  if (!payload?.length) return null

  return (
    <div className={cn('flex flex-wrap items-center justify-center gap-4 pt-3 text-xs', className)}>
      {payload.map((item, idx) => {
        const key = String(item.dataKey || item.value || idx)
        const cfg = config[key]
        return (
          <div key={key} className="flex items-center gap-1.5 text-[var(--color-muted-text)]">
            <span
              className="h-2.5 w-2.5 rounded-[2px]"
              style={{ backgroundColor: item.color || cfg?.color || 'var(--color-text)' }}
            />
            <span>{cfg?.label || item.value}</span>
          </div>
        )
      })}
    </div>
  )
}
