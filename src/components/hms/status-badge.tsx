'use client'

import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'
import { statusVariant } from '@/lib/format'

const VARIANT_CLASS: Record<string, string> = {
  success: 'border-transparent bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
  warning: 'border-transparent bg-amber-500/15 text-amber-700 dark:text-amber-300',
  destructive: 'border-transparent bg-rose-500/15 text-rose-700 dark:text-rose-300',
  info: 'border-transparent bg-sky-500/15 text-sky-700 dark:text-sky-300',
  secondary: 'border-transparent bg-secondary text-secondary-foreground',
  default: 'border-transparent bg-primary text-primary-foreground',
  outline: 'text-foreground',
}

export function StatusBadge({ status, className }: { status: string; className?: string }) {
  const v = statusVariant(status)
  return (
    <Badge variant="outline" className={cn(VARIANT_CLASS[v], className)}>
      {status}
    </Badge>
  )
}
