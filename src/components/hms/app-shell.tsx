'use client'

import { useAuth } from '@/store/app-store'
import { LoginScreen } from './login-screen'
import { Sidebar } from './sidebar'
import { Topbar } from './topbar'
import { ModuleRouter } from './module-router'
import { useQuery } from '@tanstack/react-query'
import { apiFetch } from '@/lib/api'
import { HeartPulse } from 'lucide-react'

export function AppShell() {
  const { user, hasHydrated } = useAuth()

  const { data: settings } = useQuery({
    queryKey: ['settings'],
    queryFn: () => apiFetch<Record<string, string>>('/api/settings'),
    enabled: !!user,
  })

  // Avoid hydration flash — wait for persisted auth to hydrate
  if (!hasHydrated) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-3 text-muted-foreground">
          <div className="flex size-12 items-center justify-center rounded-2xl bg-primary text-primary-foreground animate-pulse">
            <HeartPulse className="size-6" />
          </div>
          <p className="text-sm">Loading CarePlus…</p>
        </div>
      </div>
    )
  }

  if (!user) return <LoginScreen />

  return (
    <div className="flex min-h-screen flex-col bg-muted/20">
      <Sidebar />
      <div className="flex min-h-screen flex-col lg:pl-64">
        <Topbar />
        <main className="flex-1 p-4 sm:p-6">
          <div className="mx-auto w-full max-w-7xl">
            <ModuleRouter />
          </div>
        </main>
        <footer className="mt-auto border-t bg-background px-4 py-3 sm:px-6">
          <div className="mx-auto flex w-full max-w-7xl flex-col items-center justify-between gap-2 text-xs text-muted-foreground sm:flex-row">
            <div className="flex items-center gap-2">
              <HeartPulse className="size-3.5 text-primary" />
              <span className="font-medium text-foreground">{settings?.hospitalName || 'CarePlus Medical Center'}</span>
              <span className="hidden sm:inline">· Hospital Management System</span>
            </div>
            <div className="flex items-center gap-3">
              <span>v1.0.0</span>
              <span className="hidden sm:inline">·</span>
              <span>© {new Date().getFullYear()} CarePlus. All rights reserved.</span>
            </div>
          </div>
        </footer>
      </div>
    </div>
  )
}
