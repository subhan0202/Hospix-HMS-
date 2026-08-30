'use client'

import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { Role, SessionUser } from '@/lib/types'

interface AuthState {
  user: SessionUser | null
  setUser: (u: SessionUser | null) => void
  logout: () => void
  hasHydrated: boolean
  setHydrated: (v: boolean) => void
}

export const useAuth = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      hasHydrated: false,
      setUser: (u) => set({ user: u }),
      logout: () => set({ user: null }),
      setHydrated: (v) => set({ hasHydrated: v }),
    }),
    {
      name: 'careplus-auth',
      onRehydrateStorage: () => (state) => {
        state?.setHydrated(true)
      },
    }
  )
)

// Navigation store — tracks current module + selected entity for SPA routing
export type ModuleId =
  | 'dashboard' | 'patients' | 'doctors' | 'appointments' | 'departments'
  | 'admissions' | 'beds' | 'pharmacy' | 'laboratory' | 'billing'
  | 'staff' | 'reports' | 'settings' | 'profile'

interface NavState {
  module: ModuleId
  selectedPatientId: string | null
  selectedDoctorId: string | null
  setModule: (m: ModuleId) => void
  selectPatient: (id: string | null) => void
  selectDoctor: (id: string | null) => void
  sidebarOpen: boolean
  setSidebarOpen: (v: boolean) => void
}

export const useNav = create<NavState>((set) => ({
  module: 'dashboard',
  selectedPatientId: null,
  selectedDoctorId: null,
  sidebarOpen: false,
  setModule: (m) => set({ module: m, sidebarOpen: false, selectedPatientId: null, selectedDoctorId: null }),
  selectPatient: (id) => set({ selectedPatientId: id }),
  selectDoctor: (id) => set({ selectedDoctorId: id }),
  setSidebarOpen: (v) => set({ sidebarOpen: v }),
}))

export const ROLE_BADGE_COLOR: Record<Role, string> = {
  ADMIN: 'bg-rose-500/15 text-rose-600 dark:text-rose-400',
  DOCTOR: 'bg-teal-500/15 text-teal-600 dark:text-teal-400',
  RECEPTIONIST: 'bg-amber-500/15 text-amber-600 dark:text-amber-400',
  NURSE: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400',
  PHARMACIST: 'bg-violet-500/15 text-violet-600 dark:text-violet-400',
  LAB_TECHNICIAN: 'bg-cyan-500/15 text-cyan-600 dark:text-cyan-400',
  ACCOUNTANT: 'bg-orange-500/15 text-orange-600 dark:text-orange-400',
}
