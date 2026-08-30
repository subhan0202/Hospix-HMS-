'use client'

import { useNav, useAuth, ROLE_BADGE_COLOR, type ModuleId } from '@/store/app-store'
import { canAccess, ROLE_LABELS } from '@/lib/types'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { ScrollArea } from '@/components/ui/scroll-area'
import {
  LayoutDashboard, Users, Stethoscope, CalendarDays, Building2, BedDouble,
  Pill, FlaskConical, Receipt, UserCog, BarChart3, Settings, HeartPulse, X, ShieldCheck,
} from 'lucide-react'

const NAV_ITEMS: { id: ModuleId; label: string; icon: React.ComponentType<{ className?: string }>; group?: string }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, group: 'Overview' },
  { id: 'patients', label: 'Patients', icon: Users, group: 'Clinical' },
  { id: 'doctors', label: 'Doctors', icon: Stethoscope, group: 'Clinical' },
  { id: 'appointments', label: 'Appointments', icon: CalendarDays, group: 'Clinical' },
  { id: 'departments', label: 'Departments', icon: Building2, group: 'Clinical' },
  { id: 'admissions', label: 'Admissions', icon: BedDouble, group: 'Ward' },
  { id: 'beds', label: 'Beds & Rooms', icon: BedDouble, group: 'Ward' },
  { id: 'pharmacy', label: 'Pharmacy', icon: Pill, group: 'Services' },
  { id: 'laboratory', label: 'Laboratory', icon: FlaskConical, group: 'Services' },
  { id: 'billing', label: 'Billing', icon: Receipt, group: 'Finance' },
  { id: 'staff', label: 'Staff', icon: UserCog, group: 'Administration' },
  { id: 'reports', label: 'Reports', icon: BarChart3, group: 'Administration' },
  { id: 'settings', label: 'Settings', icon: Settings, group: 'Administration' },
]

export function Sidebar() {
  const { module, setModule, sidebarOpen, setSidebarOpen } = useNav()
  const user = useAuth((s) => s.user)

  const items = NAV_ITEMS.filter((it) => (user ? canAccess(user.role, it.id) : true))
  const grouped = items.reduce<Record<string, typeof items>>((acc, it) => {
    const g = it.group || 'Main'
    if (!acc[g]) acc[g] = []
    acc[g].push(it)
    return acc
  }, {})

  return (
    <>
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-40 bg-black/40 backdrop-blur-sm lg:hidden" onClick={() => setSidebarOpen(false)} />
      )}

      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r bg-sidebar text-sidebar-foreground transition-transform lg:translate-x-0',
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        )}
      >
        {/* Brand */}
        <div className="flex h-16 items-center justify-between gap-2 border-b px-4">
          <div className="flex items-center gap-2.5">
            <div className="flex size-9 items-center justify-center rounded-xl bg-primary text-primary-foreground">
              <HeartPulse className="size-5" />
            </div>
            <div className="leading-tight">
              <p className="text-sm font-bold tracking-tight">CarePlus</p>
              <p className="text-[11px] text-muted-foreground">Medical Center</p>
            </div>
          </div>
          <Button variant="ghost" size="icon" className="size-8 lg:hidden" onClick={() => setSidebarOpen(false)}>
            <X className="size-4" />
          </Button>
        </div>

        {/* Nav */}
        <ScrollArea className="flex-1 px-3 py-4">
          <nav className="space-y-5">
            {Object.entries(grouped).map(([group, groupItems]) => (
              <div key={group} className="space-y-1">
                <p className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{group}</p>
                {groupItems.map((item) => {
                  const active = module === item.id
                  return (
                    <button
                      key={item.id}
                      onClick={() => setModule(item.id)}
                      className={cn(
                        'flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                        active
                          ? 'bg-primary text-primary-foreground shadow-sm'
                          : 'text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground'
                      )}
                    >
                      <item.icon className="size-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </button>
                  )
                })}
              </div>
            ))}
          </nav>
        </ScrollArea>

        {/* Role badge */}
        {user && (
          <div className="border-t p-3">
            <div className="flex items-center gap-2 rounded-lg bg-muted/50 px-3 py-2">
              <ShieldCheck className="size-4 text-muted-foreground" />
              <div className="min-w-0 flex-1">
                <p className="text-xs font-medium">Role: {ROLE_LABELS[user.role]}</p>
                <p className="truncate text-[11px] text-muted-foreground">{user.email}</p>
              </div>
              <span className={cn('rounded-md px-1.5 py-0.5 text-[10px] font-semibold', ROLE_BADGE_COLOR[user.role])}>
                {user.role}
              </span>
            </div>
          </div>
        )}
      </aside>
    </>
  )
}
