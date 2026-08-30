'use client'

import { useQuery } from '@tanstack/react-query'
import { apiFetch } from '@/lib/api'
import type { DashboardStats } from '@/lib/types'
import { fmtCurrency, fmtDate, fmtNumber } from '@/lib/format'
import { StatCard } from '@/components/hms/stat-card'
import { StatusBadge } from '@/components/hms/status-badge'
import { ColorAvatar, SectionCard } from '@/components/hms/ui-bits'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { Button } from '@/components/ui/button'
import { useNav } from '@/store/app-store'
import {
  BarChart, Bar, CartesianGrid, Legend, Line, LineChart, Pie, PieChart, Cell,
  ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts'
import {
  Users, Stethoscope, CalendarDays, BedDouble, UserCog, Clock,
  Wallet, AlertTriangle, FlaskConical, Receipt, ArrowRight, TrendingUp, Activity,
} from 'lucide-react'

interface DashboardData {
  stats: DashboardStats & { reservedBeds: number; maintenanceBeds: number; expiredMeds: number }
  charts: {
    patientRegistrations: { label: string; count: number }[]
    appointmentStats: { name: string; value: number; color?: string }[]
    revenueByDay: { label: string; amount: number }[]
    departmentStats: { name: string; doctors: number; patients: number }[]
  }
  recent: {
    patients: { id: string; patientNo: string; fullName: string; phone: string; status: string; department?: { name: string } | null; createdAt: string }[]
    appointments: { id: string; appointmentNo: string; date: string; time: string; status: string; patient: { fullName: string; patientNo: string }; doctor: { name: string } }[]
    upcoming: { id: string; appointmentNo: string; date: string; time: string; status: string; patient: { fullName: string }; doctor: { name: string } }[]
    invoices: { id: string; invoiceNo: string; date: string; patient: { fullName: string }; total: number; paid: number; paymentStatus: string }[]
  }
}

export function DashboardView() {
  const setModule = useNav((s) => s.setModule)
  const { data, isLoading } = useQuery({
    queryKey: ['dashboard'],
    queryFn: () => apiFetch<DashboardData>('/api/dashboard'),
    refetchInterval: 60_000,
  })

  if (isLoading || !data) {
    return (
      <div className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-28" />)}
        </div>
        <div className="grid gap-4 lg:grid-cols-3">
          <Skeleton className="h-80 lg:col-span-2" />
          <Skeleton className="h-80" />
        </div>
      </div>
    )
  }

  const { stats, charts, recent } = data

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold tracking-tight">Dashboard Overview</h1>
        <p className="text-sm text-muted-foreground">Real-time snapshot of hospital operations · {fmtDate(new Date(), { withTime: true })}</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard title="Total Patients" value={fmtNumber(stats.totalPatients)} icon={Users} tone="teal" hint={`${stats.totalPatients} registered`} onClick={() => setModule('patients')} />
        <StatCard title="Total Doctors" value={fmtNumber(stats.totalDoctors)} icon={Stethoscope} tone="violet" hint="Active medical staff" onClick={() => setModule('doctors')} />
        <StatCard title="Appointments Today" value={fmtNumber(stats.todaysAppointments)} icon={CalendarDays} tone="sky" hint={`${stats.pendingAppointments} pending`} onClick={() => setModule('appointments')} />
        <StatCard title="Available Beds" value={fmtNumber(stats.availableBeds)} icon={BedDouble} tone="emerald" hint={`${stats.occupiedBeds} occupied / ${stats.totalBeds} total`} onClick={() => setModule('beds')} />
        <StatCard title="Total Staff" value={fmtNumber(stats.totalStaff)} icon={UserCog} tone="orange" hint="Across all departments" onClick={() => setModule('staff')} />
        <StatCard title="Today's Revenue" value={fmtCurrency(stats.todaysRevenue)} icon={Wallet} tone="emerald" hint="Collected today" onClick={() => setModule('billing')} />
        <StatCard title="Pending Appointments" value={fmtNumber(stats.pendingAppointments)} icon={Clock} tone="amber" hint="Awaiting confirmation" onClick={() => setModule('appointments')} />
        <StatCard title="Pending Invoices" value={fmtNumber(stats.pendingInvoices)} icon={Receipt} tone="rose" hint={`${stats.pendingLabs} lab tests pending`} onClick={() => setModule('billing')} />
      </div>

      {(stats.lowStockMeds > 0 || stats.expiredMeds > 0 || stats.pendingLabs > 0) && (
        <div className="grid gap-3 sm:grid-cols-3">
          {stats.lowStockMeds > 0 && (
            <button onClick={() => setModule('pharmacy')} className="flex items-center gap-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-left transition-colors hover:bg-amber-100 dark:border-amber-900/50 dark:bg-amber-950/30">
              <AlertTriangle className="size-5 text-amber-600" />
              <div>
                <p className="text-sm font-medium text-amber-900 dark:text-amber-200">{stats.lowStockMeds} medicines low on stock</p>
                <p className="text-xs text-amber-700 dark:text-amber-300">Review pharmacy inventory</p>
              </div>
            </button>
          )}
          {stats.expiredMeds > 0 && (
            <button onClick={() => setModule('pharmacy')} className="flex items-center gap-3 rounded-lg border border-rose-200 bg-rose-50 p-3 text-left transition-colors hover:bg-rose-100 dark:border-rose-900/50 dark:bg-rose-950/30">
              <AlertTriangle className="size-5 text-rose-600" />
              <div>
                <p className="text-sm font-medium text-rose-900 dark:text-rose-200">{stats.expiredMeds} expired medicines</p>
                <p className="text-xs text-rose-700 dark:text-rose-300">Remove from inventory</p>
              </div>
            </button>
          )}
          {stats.pendingLabs > 0 && (
            <button onClick={() => setModule('laboratory')} className="flex items-center gap-3 rounded-lg border border-sky-200 bg-sky-50 p-3 text-left transition-colors hover:bg-sky-100 dark:border-sky-900/50 dark:bg-sky-950/30">
              <FlaskConical className="size-5 text-sky-600" />
              <div>
                <p className="text-sm font-medium text-sky-900 dark:text-sky-200">{stats.pendingLabs} lab tests pending</p>
                <p className="text-xs text-sky-700 dark:text-sky-300">Awaiting results</p>
              </div>
            </button>
          )}
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-3">
        <SectionCard title="Patient Registrations" description="Last 7 days" className="lg:col-span-2">
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={charts.patientRegistrations} margin={{ left: -20, right: 8, top: 8, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="oklch(0.9 0.005 200)" vertical={false} />
                <XAxis dataKey="label" tickLine={false} axisLine={false} fontSize={12} stroke="oklch(0.5 0.01 220)" />
                <YAxis tickLine={false} axisLine={false} fontSize={12} stroke="oklch(0.5 0.01 220)" allowDecimals={false} />
                <Tooltip contentStyle={{ borderRadius: 8, border: '1px solid oklch(0.9 0.005 200)', fontSize: 12 }} />
                <Line type="monotone" dataKey="count" name="New Patients" stroke="oklch(0.52 0.11 195)" strokeWidth={2.5} dot={{ r: 4, fill: 'oklch(0.52 0.11 195)' }} activeDot={{ r: 6 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </SectionCard>

        <SectionCard title="Appointment Status" description="Distribution">
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={charts.appointmentStats} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={50} outerRadius={80} paddingAngle={2}>
                  {charts.appointmentStats.map((entry, i) => (
                    <Cell key={i} fill={entry.color || '#94a3b8'} />
                  ))}
                </Pie>
                <Tooltip contentStyle={{ borderRadius: 8, border: '1px solid oklch(0.9 0.005 200)', fontSize: 12 }} />
                <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </SectionCard>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <SectionCard title="Revenue (7 days)" description="Daily collected amount">
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={charts.revenueByDay} margin={{ left: 0, right: 8, top: 8, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="oklch(0.9 0.005 200)" vertical={false} />
                <XAxis dataKey="label" tickLine={false} axisLine={false} fontSize={12} stroke="oklch(0.5 0.01 220)" />
                <YAxis tickLine={false} axisLine={false} fontSize={12} stroke="oklch(0.5 0.01 220)" tickFormatter={(v) => `${v / 1000}k`} />
                <Tooltip contentStyle={{ borderRadius: 8, border: '1px solid oklch(0.9 0.005 200)', fontSize: 12 }} formatter={(v: number) => fmtCurrency(v)} />
                <Bar dataKey="amount" name="Revenue" fill="oklch(0.6 0.12 160)" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </SectionCard>

        <SectionCard title="Department Statistics" description="Doctors & patients per department" className="lg:col-span-2">
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={charts.departmentStats} margin={{ left: 0, right: 8, top: 8, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="oklch(0.9 0.005 200)" vertical={false} />
                <XAxis dataKey="name" tickLine={false} axisLine={false} fontSize={11} stroke="oklch(0.5 0.01 220)" interval={0} angle={-15} textAnchor="end" height={50} />
                <YAxis tickLine={false} axisLine={false} fontSize={12} stroke="oklch(0.5 0.01 220)" allowDecimals={false} />
                <Tooltip contentStyle={{ borderRadius: 8, border: '1px solid oklch(0.9 0.005 200)', fontSize: 12 }} />
                <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="doctors" name="Doctors" fill="oklch(0.52 0.11 195)" radius={[4, 4, 0, 0]} />
                <Bar dataKey="patients" name="Patients" fill="oklch(0.65 0.18 50)" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </SectionCard>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <SectionCard
          title="Recent Patients"
          actions={<Button variant="ghost" size="sm" className="h-7 text-xs" onClick={() => setModule('patients')}>View all <ArrowRight className="ml-1 size-3" /></Button>}
        >
          <div className="space-y-1">
            {recent.patients.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">No patients yet</p>
            ) : (
              recent.patients.map((p) => (
                <div key={p.id} className="flex items-center gap-3 rounded-lg px-2 py-2 transition-colors hover:bg-accent/50">
                  <ColorAvatar name={p.fullName} color="#0ea5a4" size="sm" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{p.fullName}</p>
                    <p className="truncate text-xs text-muted-foreground">{p.patientNo} · {p.department?.name || '—'}</p>
                  </div>
                  <StatusBadge status={p.status} />
                </div>
              ))
            )}
          </div>
        </SectionCard>

        <SectionCard
          title="Upcoming Appointments"
          actions={<Button variant="ghost" size="sm" className="h-7 text-xs" onClick={() => setModule('appointments')}>View all <ArrowRight className="ml-1 size-3" /></Button>}
        >
          <div className="space-y-1">
            {recent.upcoming.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">No upcoming appointments</p>
            ) : (
              recent.upcoming.map((a) => (
                <div key={a.id} className="flex items-center gap-3 rounded-lg px-2 py-2 transition-colors hover:bg-accent/50">
                  <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <CalendarDays className="size-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{a.patient.fullName}</p>
                    <p className="truncate text-xs text-muted-foreground">{a.doctor.name} · {fmtDate(a.date)} {a.time}</p>
                  </div>
                  <StatusBadge status={a.status} />
                </div>
              ))
            )}
          </div>
        </SectionCard>

        <SectionCard
          title="Recent Payments"
          actions={<Button variant="ghost" size="sm" className="h-7 text-xs" onClick={() => setModule('billing')}>View all <ArrowRight className="ml-1 size-3" /></Button>}
        >
          <div className="space-y-1">
            {recent.invoices.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">No invoices yet</p>
            ) : (
              recent.invoices.map((inv) => (
                <div key={inv.id} className="flex items-center gap-3 rounded-lg px-2 py-2 transition-colors hover:bg-accent/50">
                  <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600">
                    <Wallet className="size-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{inv.patient.fullName}</p>
                    <p className="truncate text-xs text-muted-foreground">{inv.invoiceNo} · {fmtDate(inv.date)}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-semibold tabular-nums">{fmtCurrency(inv.total)}</p>
                    <StatusBadge status={inv.paymentStatus} />
                  </div>
                </div>
              ))
            )}
          </div>
        </SectionCard>

        <SectionCard
          title="Recent Appointments"
          actions={<Button variant="ghost" size="sm" className="h-7 text-xs" onClick={() => setModule('appointments')}>View all <ArrowRight className="ml-1 size-3" /></Button>}
        >
          <div className="space-y-1">
            {recent.appointments.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">No appointments yet</p>
            ) : (
              recent.appointments.map((a) => (
                <div key={a.id} className="flex items-center gap-3 rounded-lg px-2 py-2 transition-colors hover:bg-accent/50">
                  <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-violet-500/10 text-violet-600">
                    <Activity className="size-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{a.patient.fullName}</p>
                    <p className="truncate text-xs text-muted-foreground">{a.doctor.name} · {fmtDate(a.date)} {a.time}</p>
                  </div>
                  <StatusBadge status={a.status} />
                </div>
              ))
            )}
          </div>
        </SectionCard>
      </div>

      <Card>
        <CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex size-11 items-center justify-center rounded-xl bg-teal-500/12 text-teal-600">
              <TrendingUp className="size-5" />
            </div>
            <div>
              <p className="text-sm font-medium">Bed Occupancy Summary</p>
              <p className="text-xs text-muted-foreground">Current ward capacity utilization</p>
            </div>
          </div>
          <div className="flex items-center gap-6">
            <div className="text-center">
              <p className="text-2xl font-bold text-emerald-600">{stats.availableBeds}</p>
              <p className="text-xs text-muted-foreground">Available</p>
            </div>
            <div className="text-center">
              <p className="text-2xl font-bold text-rose-600">{stats.occupiedBeds}</p>
              <p className="text-xs text-muted-foreground">Occupied</p>
            </div>
            <div className="text-center">
              <p className="text-2xl font-bold text-amber-600">{stats.reservedBeds}</p>
              <p className="text-xs text-muted-foreground">Reserved</p>
            </div>
            <div className="text-center">
              <p className="text-2xl font-bold text-muted-foreground">{stats.maintenanceBeds}</p>
              <p className="text-xs text-muted-foreground">Maintenance</p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
