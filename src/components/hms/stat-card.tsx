'use client'

import { Card } from '@/components/ui/card'
import { cn } from '@/lib/utils'
import { ArrowDownRight, ArrowUpRight } from 'lucide-react'

interface StatCardProps {
  title: string
  value: string | number
  icon: React.ComponentType<{ className?: string }>
  tone?: 'teal' | 'violet' | 'amber' | 'emerald' | 'rose' | 'sky' | 'cyan' | 'orange'
  hint?: string
  trend?: { value: string; up: boolean }
  onClick?: () => void
}

const TONE_CLASS: Record<NonNullable<StatCardProps['tone']>, string> = {
  teal: 'bg-teal-500/12 text-teal-600 dark:text-teal-400',
  violet: 'bg-violet-500/12 text-violet-600 dark:text-violet-400',
  amber: 'bg-amber-500/12 text-amber-600 dark:text-amber-400',
  emerald: 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400',
  rose: 'bg-rose-500/12 text-rose-600 dark:text-rose-400',
  sky: 'bg-sky-500/12 text-sky-600 dark:text-sky-400',
  cyan: 'bg-cyan-500/12 text-cyan-600 dark:text-cyan-400',
  orange: 'bg-orange-500/12 text-orange-600 dark:text-orange-400',
}

export function StatCard({ title, value, icon: Icon, tone = 'teal', hint, trend, onClick }: StatCardProps) {
  return (
    <Card
      className={cn(
        'relative overflow-hidden p-5 transition-shadow',
        onClick && 'cursor-pointer hover:shadow-md'
      )}
      onClick={onClick}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-medium text-muted-foreground truncate">{title}</p>
          <p className="mt-2 text-2xl font-bold tracking-tight tabular-nums">{value}</p>
          {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
          {trend && (
            <p className={cn('mt-1 inline-flex items-center gap-1 text-xs font-medium', trend.up ? 'text-emerald-600' : 'text-rose-600')}>
              {trend.up ? <ArrowUpRight className="size-3" /> : <ArrowDownRight className="size-3" />}
              {trend.value}
            </p>
          )}
        </div>
        <div className={cn('flex size-11 shrink-0 items-center justify-center rounded-xl', TONE_CLASS[tone])}>
          <Icon className="size-5" />
        </div>
      </div>
    </Card>
  )
}
