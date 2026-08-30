'use client'

import { useNav } from '@/store/app-store'
import { DashboardView } from './views/dashboard-view'
import { PatientsView } from './views/patients-view'
import { DoctorsView } from './views/doctors-view'
import { DepartmentsView } from './views/departments-view'
import { AppointmentsView } from './views/appointments-view'
import { AdmissionsView } from './views/admissions-view'
import { BedsView } from './views/beds-view'
import { PharmacyView } from './views/pharmacy-view'
import { LaboratoryView } from './views/laboratory-view'
import { BillingView } from './views/billing-view'
import { StaffView } from './views/staff-view'
import { ReportsView } from './views/reports-view'
import { SettingsView } from './views/settings-view'

export function ModuleRouter() {
  const activeModule = useNav((s) => s.module)

  switch (activeModule) {
    case 'dashboard': return <DashboardView />
    case 'patients': return <PatientsView />
    case 'doctors': return <DoctorsView />
    case 'departments': return <DepartmentsView />
    case 'appointments': return <AppointmentsView />
    case 'admissions': return <AdmissionsView />
    case 'beds': return <BedsView />
    case 'pharmacy': return <PharmacyView />
    case 'laboratory': return <LaboratoryView />
    case 'billing': return <BillingView />
    case 'staff': return <StaffView />
    case 'reports': return <ReportsView />
    case 'settings': return <SettingsView />
    default: return <DashboardView />
  }
}
