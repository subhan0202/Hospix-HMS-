'use client'

import { useState } from 'react'
import { useTheme } from 'next-themes'
import { useAuth, useNav, ROLE_BADGE_COLOR, type ModuleId } from '@/store/app-store'
import { ROLE_LABELS } from '@/lib/types'
import { cn } from '@/lib/utils'
import { ColorAvatar } from './ui-bits'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Bell, LogOut, Menu, Moon, Search, Settings, Sun, User, Check } from 'lucide-react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { apiFetch } from '@/lib/api'
import type { Notification } from '@/lib/types'
import { toast } from 'sonner'
import { fmtDate } from '@/lib/format'

const MODULE_LABELS: Record<ModuleId, string> = {
  dashboard: 'Dashboard', patients: 'Patients', doctors: 'Doctors', appointments: 'Appointments',
  departments: 'Departments', admissions: 'Admissions', beds: 'Beds & Rooms', pharmacy: 'Pharmacy',
  laboratory: 'Laboratory', billing: 'Billing', staff: 'Staff', reports: 'Reports',
  settings: 'Settings', profile: 'Profile',
}

const NOTIF_TYPE_CLASS: Record<string, string> = {
  info: 'bg-sky-500/15 text-sky-600',
  warning: 'bg-amber-500/15 text-amber-600',
  danger: 'bg-rose-500/15 text-rose-600',
  success: 'bg-emerald-500/15 text-emerald-600',
}

export function Topbar() {
  const { user, logout } = useAuth()
  const { module, setSidebarOpen } = useNav()
  const { theme, setTheme } = useTheme()
  const qc = useQueryClient()
  const [notifOpen, setNotifOpen] = useState(false)

  const { data: notifications = [] } = useQuery({
    queryKey: ['notifications'],
    queryFn: () => apiFetch<Notification[]>('/api/notifications'),
    refetchInterval: 60_000,
  })
  const unread = notifications.filter((n) => !n.read).length

  const markAllRead = useMutation({
    mutationFn: () => apiFetch('/api/notifications', { method: 'PATCH', json: { markAllRead: true } }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['notifications'] }); toast.success('Notifications marked as read.') },
  })

  const markOneRead = useMutation({
    mutationFn: (id: string) => apiFetch('/api/notifications', { method: 'PATCH', json: { id } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['notifications'] }),
  })

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b bg-background/80 px-4 backdrop-blur-md">
      <Button variant="ghost" size="icon" className="size-9 lg:hidden" onClick={() => setSidebarOpen(true)}>
        <Menu className="size-5" />
      </Button>

      <div className="hidden min-w-0 sm:block">
        <h1 className="truncate text-base font-semibold">{MODULE_LABELS[module]}</h1>
      </div>

      {/* Search (decorative global quick-jump) */}
      <div className="relative ml-auto hidden w-full max-w-xs md:block">
        <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          placeholder="Search patients, doctors…"
          className="h-9 pl-8"
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              const q = (e.target as HTMLInputElement).value.trim()
              if (q) setSidebarOpen(false)
            }
          }}
        />
      </div>

      {/* Notifications */}
      <Popover open={notifOpen} onOpenChange={setNotifOpen}>
        <PopoverTrigger asChild>
          <Button variant="ghost" size="icon" className="relative size-9">
            <Bell className="size-5" />
            {unread > 0 && (
              <span className="absolute right-1 top-1 flex size-4 items-center justify-center rounded-full bg-rose-500 text-[10px] font-bold text-white">
                {unread > 9 ? '9+' : unread}
              </span>
            )}
          </Button>
        </PopoverTrigger>
        <PopoverContent align="end" className="w-80 p-0">
          <div className="flex items-center justify-between border-b px-4 py-3">
            <div>
              <p className="text-sm font-semibold">Notifications</p>
              <p className="text-xs text-muted-foreground">{unread} unread</p>
            </div>
            {unread > 0 && (
              <Button variant="ghost" size="sm" className="h-7 text-xs" onClick={() => markAllRead.mutate()}>
                <Check className="mr-1 size-3" /> Mark all read
              </Button>
            )}
          </div>
          <ScrollArea className="max-h-80">
            <div className="divide-y">
              {notifications.length === 0 ? (
                <p className="px-4 py-8 text-center text-sm text-muted-foreground">No notifications</p>
              ) : (
                notifications.map((n) => (
                  <button
                    key={n.id}
                    onClick={() => !n.read && markOneRead.mutate(n.id)}
                    className={cn('flex w-full gap-3 px-4 py-3 text-left transition-colors hover:bg-accent/50', !n.read && 'bg-primary/5')}
                  >
                    <span className={cn('mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full', NOTIF_TYPE_CLASS[n.type] || NOTIF_TYPE_CLASS.info)}>
                      <Bell className="size-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <p className="truncate text-sm font-medium">{n.title}</p>
                        {!n.read && <span className="size-2 shrink-0 rounded-full bg-rose-500" />}
                      </div>
                      <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">{n.message}</p>
                      <p className="mt-1 text-[11px] text-muted-foreground">{fmtDate(n.createdAt, { withTime: true })}</p>
                    </div>
                  </button>
                ))
              )}
            </div>
          </ScrollArea>
        </PopoverContent>
      </Popover>

      {/* Theme toggle */}
      <Button variant="ghost" size="icon" className="size-9" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>
        {theme === 'dark' ? <Sun className="size-5" /> : <Moon className="size-5" />}
      </Button>

      {/* User menu */}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button className="flex items-center gap-2 rounded-lg p-1 pr-2 transition-colors hover:bg-accent">
            <ColorAvatar name={user?.name || 'U'} color={user?.avatarColor} size="sm" />
            <div className="hidden text-left sm:block">
              <p className="text-sm font-medium leading-tight">{user?.name}</p>
              <p className="text-[11px] text-muted-foreground">{user ? ROLE_LABELS[user.role] : ''}</p>
            </div>
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-56">
          <DropdownMenuLabel>
            <div className="flex flex-col gap-1">
              <span className="text-sm font-medium">{user?.name}</span>
              <span className="truncate text-xs font-normal text-muted-foreground">{user?.email}</span>
              <Badge variant="outline" className={cn('mt-1 w-fit', user && ROLE_BADGE_COLOR[user.role])}>
                {user ? ROLE_LABELS[user.role] : ''}
              </Badge>
            </div>
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={() => useNav.getState().setModule('settings')}>
            <User className="mr-2 size-4" /> Profile
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => useNav.getState().setModule('settings')}>
            <Settings className="mr-2 size-4" /> Settings
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={() => { logout(); toast.success('Signed out successfully.') }} className="text-rose-600 focus:text-rose-700">
            <LogOut className="mr-2 size-4" /> Logout
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </header>
  )
}
