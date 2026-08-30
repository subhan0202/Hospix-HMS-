'use client'

import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { apiFetch } from '@/lib/api'
import { fmtCurrency, fmtDate, fmtDateInput, toCsv } from '@/lib/format'
import { PageHeader } from '@/components/hms/page-header'
import { DataTable, type Column } from '@/components/hms/data-table'
import { StatusBadge } from '@/components/hms/status-badge'
import { StatCard } from '@/components/hms/stat-card'
import { SectionCard } from '@/components/hms/ui-bits'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Progress } from '@/components/ui/progress'
import { cn } from '@/lib/utils'
import {
  LayoutDashboard, Users, CalendarDays, DollarSign, Pill, FlaskConical,
  BedDouble, Stethoscope, Printer, Download, Activity, type LucideIcon,
} from 'lucide-react'
import { toast } from 'sonner'

type ReportType = 'overview' | 'patient' | 'appointment' | 'revenue' | 'pharmacy' | 'laboratory' | 'admission' | 'bed' | 'doctor'

interface ReportTypeMeta {
  id: ReportType
  label: string
  description: string
  icon: LucideIcon
  tone: 'teal' | 'violet' | 'amber' | 'emerald' | 'rose' | 'sky' | 'cyan' | 'orange'
}

const REPORT_TYPES: ReportTypeMeta[] = [
  { id: 'overview', label: 'Overview', description: 'Hospital-wide summary', icon: LayoutDashboard, tone: 'teal' },
  { id: 'patient', label: 'Patients', description: 'Registrations & status', icon: Users, tone: 'sky' },
  { id: 'appointment', label: 'Appointments', description: 'Visit activity', icon: CalendarDays, tone: 'cyan' },
  { id: 'revenue', label: 'Revenue', description: 'Invoices & collections', icon: DollarSign, tone: 'emerald' },
  { id: 'pharmacy', label: 'Pharmacy', description: 'Stock & expiry', icon: Pill, tone: 'violet' },
  { id: 'laboratory', label: 'Laboratory', description: 'Lab test throughput', icon: FlaskConical, tone: 'orange' },
  { id: 'admission', label: 'Admissions', description: 'IPD activity', icon: Activity, tone: 'amber' },
  { id: 'bed', label: 'Bed Occupancy', description: 'Ward utilization', icon: BedDouble, tone: 'rose' },
  { id: 'doctor', label: 'Doctors', description: 'Doctor performance', icon: Stethoscope, tone: 'teal' },
]

const TONE_BG: Record<ReportTypeMeta['tone'], string> = {
  teal: 'bg-teal-500/12 text-teal-600 dark:text-teal-400',
  violet: 'bg-violet-500/12 text-violet-600 dark:text-violet-400',
  amber: 'bg-amber-500/12 text-amber-600 dark:text-amber-400',
  emerald: 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400',
  rose: 'bg-rose-500/12 text-rose-600 dark:text-rose-400',
  sky: 'bg-sky-500/12 text-sky-600 dark:text-sky-400',
  cyan: 'bg-cyan-500/12 text-cyan-600 dark:text-cyan-400',
  orange: 'bg-orange-500/12 text-orange-600 dark:text-orange-400',
}

function defaultFrom(): string {
  return fmtDateInput(new Date(Date.now() - 30 * 24 * 3600 * 1000))
}
function defaultTo(): string {
  return fmtDateInput(new Date())
}

// --- Type for any tabular report row (loose typing for flexibility) ---
type Row = Record<string, unknown> & { id?: string; _csvId?: string }

export function ReportsView() {
  const [type, setType] = useState<ReportType>('overview')
  const [from, setFrom] = useState(defaultFrom())
  const [to, setTo] = useState(defaultTo())

  const queryParams = useMemo(() => {
    const p = new URLSearchParams()
    p.set('type', type)
    // overview doesn't really need range but the API accepts it; bed/pharmacy/doctor ignore it.
    if (from) p.set('from', from)
    if (to) p.set('to', to)
    return p.toString()
  }, [type, from, to])

  const { data, isLoading, isFetching } = useQuery({
    queryKey: ['report', queryParams],
    queryFn: () => apiFetch<{ summary: Record<string, unknown>; rows?: Row[] }>(`/api/reports?${queryParams}`),
  })

  const summary = data?.summary ?? {}
  const rows = data?.rows ?? []

  // Flatten rows for CSV — convert nested objects to readable strings.
  const csvRows = useMemo(() => {
    if (!rows.length) return []
    return rows.map((r, i) => {
      const flat: Record<string, unknown> = {}
      for (const [k, v] of Object.entries(r)) {
        if (v === null || v === undefined) flat[k] = ''
        else if (typeof v === 'object') {
          const obj = v as Record<string, unknown>
          if (obj.fullName) flat[k] = obj.fullName
          else if (obj.name) flat[k] = obj.name
          else if (obj.roomNo) flat[k] = obj.roomNo
          else if (obj.patientNo) flat[k] = obj.patientNo
          else if (obj.bedNo) flat[k] = obj.bedNo
          else flat[k] = JSON.stringify(v)
        } else flat[k] = v
      }
      if (!flat.id) flat.id = i + 1
      return flat
    })
  }, [rows])

  const exportCsv = () => {
    if (!csvRows.length) {
      toast.error('Nothing to export for this report.')
      return
    }
    const csv = toCsv(csvRows)
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${type}-report.csv`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
    toast.success(`Exported ${csvRows.length} rows to ${type}-report.csv`)
  }

  const activeMeta = REPORT_TYPES.find((r) => r.id === type)!

  return (
    <div className="space-y-5">
      <PageHeader
        title="Reports"
        description="Generate, print and export operational insights across CarePlus."
        breadcrumb={[{ label: 'Home' }, { label: 'Reports' }]}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => window.print()}><Printer className="mr-1.5 size-4" /> Print</Button>
            <Button variant="outline" size="sm" onClick={exportCsv} disabled={!rows.length}><Download className="mr-1.5 size-4" /> Export CSV</Button>
          </div>
        }
      />

      {/* Filters — hidden on print */}
      <div className="no-print grid gap-3 sm:grid-cols-[1fr_auto_auto] sm:items-end">
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="from">From Date</Label>
            <Input id="from" type="date" value={from} onChange={(e) => setFrom(e.target.value)} max={to || undefined} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="to">To Date</Label>
            <Input id="to" type="date" value={to} onChange={(e) => setTo(e.target.value)} min={from || undefined} />
          </div>
        </div>
        <Button variant="ghost" size="sm" onClick={() => { setFrom(defaultFrom()); setTo(defaultTo()) }}>Last 30 days</Button>
      </div>

      {/* Report type selector — hidden on print */}
      <div className="no-print grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-3 xl:grid-cols-9">
        {REPORT_TYPES.map((rt) => {
          const Icon = rt.icon
          const active = rt.id === type
          return (
            <button
              key={rt.id}
              onClick={() => setType(rt.id)}
              className={cn(
                'group flex flex-col items-start gap-2 rounded-lg border bg-card p-3 text-left transition-all hover:shadow-sm',
                active ? 'border-primary ring-1 ring-primary/30' : 'border-border'
              )}
            >
              <div className={cn('flex size-9 items-center justify-center rounded-lg', TONE_BG[rt.tone])}>
                <Icon className="size-4.5" />
              </div>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">{rt.label}</p>
                <p className="truncate text-xs text-muted-foreground">{rt.description}</p>
              </div>
            </button>
          )
        })}
      </div>

      {/* Printable area */}
      <div className="print-container space-y-5">
        <ReportHeader type={activeMeta.label} from={from} to={to} isFetching={isFetching} />

        {isLoading ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => <div key={i} className="h-28 animate-pulse rounded-lg bg-muted" />)}
          </div>
        ) : type === 'overview' ? (
          <OverviewReport summary={summary} />
        ) : (
          <TabularReport type={type} summary={summary} rows={rows} loading={isLoading} />
        )}
      </div>
    </div>
  )
}

function ReportHeader({ type, from, to, isFetching }: { type: string; from: string; to: string; isFetching: boolean }) {
  return (
    <div className="flex flex-col gap-1 border-b pb-3">
      <div className="flex items-center gap-2">
        <h2 className="text-lg font-semibold">{type} Report</h2>
        {isFetching && <span className="text-xs text-muted-foreground">refreshing…</span>}
      </div>
      <p className="text-sm text-muted-foreground">
        Period: {fmtDate(from)} — {fmtDate(to)}
      </p>
    </div>
  )
}

function OverviewReport({ summary }: { summary: Record<string, unknown> }) {
  const s = summary as {
    patients?: number; doctors?: number; staff?: number; appointments?: number; admissions?: number;
    labs?: number; revenue?: number; lowStockMeds?: number; expiredMeds?: number;
    totalBeds?: number; occupiedBeds?: number; availableBeds?: number;
  }
  const total = s.totalBeds ?? 0
  const occupied = s.occupiedBeds ?? 0
  const rate = total ? Math.round((occupied / total) * 100) : 0

  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard title="Patients" value={(s.patients ?? 0).toLocaleString()} icon={Users} tone="sky" hint="Total registered" />
        <StatCard title="Doctors" value={(s.doctors ?? 0).toLocaleString()} icon={Stethoscope} tone="teal" hint="On staff" />
        <StatCard title="Staff" value={(s.staff ?? 0).toLocaleString()} icon={Activity} tone="violet" hint="Total employees" />
        <StatCard title="Appointments" value={(s.appointments ?? 0).toLocaleString()} icon={CalendarDays} tone="cyan" hint="In selected period" />
        <StatCard title="Admissions" value={(s.admissions ?? 0).toLocaleString()} icon={BedDouble} tone="amber" hint="In selected period" />
        <StatCard title="Lab Tests" value={(s.labs ?? 0).toLocaleString()} icon={FlaskConical} tone="orange" hint="In selected period" />
        <StatCard title="Revenue" value={fmtCurrency(s.revenue ?? 0)} icon={DollarSign} tone="emerald" hint="In selected period" />
        <StatCard title="Low Stock Meds" value={(s.lowStockMeds ?? 0).toLocaleString()} icon={Pill} tone="rose" hint={`${s.expiredMeds ?? 0} expired`} />
      </div>

      <SectionCard title="Bed Occupancy" description={`${occupied} of ${total} beds occupied · ${rate}% utilization`}>
        <div className="space-y-3">
          <Progress value={rate} className="h-3" />
          <div className="grid gap-3 sm:grid-cols-3">
            <MiniStat label="Total Beds" value={total} tone="text-foreground" />
            <MiniStat label="Occupied" value={occupied} tone="text-sky-600 dark:text-sky-400" />
            <MiniStat label="Available" value={s.availableBeds ?? 0} tone="text-emerald-600 dark:text-emerald-400" />
          </div>
        </div>
      </SectionCard>
    </div>
  )
}

function MiniStat({ label, value, tone }: { label: string; value: number; tone: string }) {
  return (
    <div className="rounded-lg border bg-muted/30 p-3">
      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className={cn('mt-1 text-xl font-bold tabular-nums', tone)}>{value.toLocaleString()}</p>
    </div>
  )
}

// --- Tabular report with summary cards + DataTable ---
function TabularReport({ type, summary, rows, loading }: { type: ReportType; summary: Record<string, unknown>; rows: Row[]; loading: boolean }) {
  const { columns, csvColumns } = useReportColumns(type)
  const cards = useSummaryCards(type, summary)

  return (
    <div className="space-y-5">
      {cards.length > 0 && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {cards.map((c) => <StatCard key={c.title} title={c.title} value={c.value} icon={c.icon} tone={c.tone} />)}
        </div>
      )}

      <DataTable
        columns={columns}
        rows={rows}
        loading={loading}
        searchable
        searchPlaceholder="Search this report…"
        rowKey={(r, i) => String(r.id ?? r._csvId ?? i)}
        emptyTitle="No records in this period"
        emptyDescription="Try widening the date range or pick a different report."
      />
    </div>
  )
}

interface SummaryCardDef {
  title: string
  value: string | number
  icon: LucideIcon
  tone: ReportTypeMeta['tone']
}

function useSummaryCards(type: ReportType, summary: Record<string, unknown>): SummaryCardDef[] {
  const s = summary as Record<string, number>
  switch (type) {
    case 'patient':
      return [
        { title: 'Total Patients', value: (s.total ?? 0).toLocaleString(), icon: Users, tone: 'sky' },
        { title: 'Active', value: (s.active ?? 0).toLocaleString(), icon: Users, tone: 'emerald' },
        { title: 'Admitted', value: (s.admitted ?? 0).toLocaleString(), icon: BedDouble, tone: 'amber' },
      ]
    case 'appointment':
      return [
        { title: 'Total', value: (s.total ?? 0).toLocaleString(), icon: CalendarDays, tone: 'cyan' },
        { title: 'Completed', value: (s.completed ?? 0).toLocaleString(), icon: CalendarDays, tone: 'emerald' },
        { title: 'Pending', value: (s.pending ?? 0).toLocaleString(), icon: CalendarDays, tone: 'amber' },
        { title: 'Cancelled', value: (s.cancelled ?? 0).toLocaleString(), icon: CalendarDays, tone: 'rose' },
      ]
    case 'revenue':
      return [
        { title: 'Invoices', value: (s.totalInvoices ?? 0).toLocaleString(), icon: DollarSign, tone: 'teal' },
        { title: 'Total Revenue', value: fmtCurrency(s.totalRevenue ?? 0), icon: DollarSign, tone: 'emerald' },
        { title: 'Collected', value: fmtCurrency(s.totalCollected ?? 0), icon: DollarSign, tone: 'cyan' },
        { title: 'Outstanding', value: fmtCurrency(s.totalOutstanding ?? 0), icon: DollarSign, tone: 'rose' },
      ]
    case 'pharmacy':
      return [
        { title: 'Total Medicines', value: (s.totalMedicines ?? 0).toLocaleString(), icon: Pill, tone: 'violet' },
        { title: 'Low Stock', value: (s.lowStock ?? 0).toLocaleString(), icon: Pill, tone: 'amber' },
        { title: 'Expiring Soon', value: (s.expiringSoon ?? 0).toLocaleString(), icon: Pill, tone: 'orange' },
        { title: 'Stock Value', value: fmtCurrency(s.stockValue ?? 0), icon: DollarSign, tone: 'emerald' },
      ]
    case 'laboratory':
      return [
        { title: 'Total Tests', value: (s.total ?? 0).toLocaleString(), icon: FlaskConical, tone: 'orange' },
        { title: 'Completed', value: (s.completed ?? 0).toLocaleString(), icon: FlaskConical, tone: 'emerald' },
        { title: 'In Progress', value: (s.inProgress ?? 0).toLocaleString(), icon: FlaskConical, tone: 'cyan' },
        { title: 'Revenue', value: fmtCurrency(s.revenue ?? 0), icon: DollarSign, tone: 'teal' },
      ]
    case 'admission':
      return [
        { title: 'Total', value: (s.total ?? 0).toLocaleString(), icon: Activity, tone: 'amber' },
        { title: 'Admitted', value: (s.admitted ?? 0).toLocaleString(), icon: BedDouble, tone: 'sky' },
        { title: 'Discharged', value: (s.discharged ?? 0).toLocaleString(), icon: Activity, tone: 'emerald' },
        { title: 'Transferred', value: (s.transferred ?? 0).toLocaleString(), icon: Activity, tone: 'violet' },
      ]
    case 'bed':
      return [
        { title: 'Total Beds', value: (s.total ?? 0).toLocaleString(), icon: BedDouble, tone: 'teal' },
        { title: 'Available', value: (s.available ?? 0).toLocaleString(), icon: BedDouble, tone: 'emerald' },
        { title: 'Occupied', value: (s.occupied ?? 0).toLocaleString(), icon: BedDouble, tone: 'sky' },
        { title: 'Occupancy Rate', value: `${s.occupancyRate ?? 0}%`, icon: Activity, tone: 'amber' },
      ]
    case 'doctor':
      return [
        { title: 'Total Doctors', value: (s.total ?? 0).toLocaleString(), icon: Stethoscope, tone: 'teal' },
        { title: 'Active', value: (s.active ?? 0).toLocaleString(), icon: Stethoscope, tone: 'emerald' },
      ]
    default:
      return []
  }
}

function useReportColumns(type: ReportType): { columns: Column<Row>[]; csvColumns: string[] } {
  switch (type) {
    case 'patient':
      return {
        columns: [
          { key: 'patientNo', header: 'Patient No', cell: (r) => <span className="font-mono text-xs">{String(r.patientNo ?? '—')}</span> },
          { key: 'fullName', header: 'Name', cell: (r) => <span className="font-medium">{String(r.fullName ?? '—')}</span> },
          { key: 'department', header: 'Department', cell: (r) => <span className="text-sm">{(r.department as { name?: string })?.name ?? '—'}</span>, hideOnMobile: true },
          { key: 'status', header: 'Status', cell: (r) => <StatusBadge status={String(r.status ?? '—')} /> },
          { key: 'appts', header: 'Appts', cell: (r) => <span className="tabular-nums">{((r._count as { appointments?: number })?.appointments) ?? 0}</span>, hideOnMobile: true, className: 'text-right' },
          { key: 'adms', header: 'Admissions', cell: (r) => <span className="tabular-nums">{((r._count as { admissions?: number })?.admissions) ?? 0}</span>, hideOnMobile: true, className: 'text-right' },
        ],
        csvColumns: ['patientNo', 'fullName', 'department', 'status', 'appointments', 'admissions'],
      }
    case 'appointment':
      return {
        columns: [
          { key: 'appointmentNo', header: 'Appt No', cell: (r) => <span className="font-mono text-xs">{String(r.appointmentNo ?? '—')}</span> },
          { key: 'date', header: 'Date', cell: (r) => <span className="text-sm">{fmtDate(r.date as string)}</span> },
          { key: 'patient', header: 'Patient', cell: (r) => <span className="text-sm font-medium">{(r.patient as { fullName?: string })?.fullName ?? '—'}</span> },
          { key: 'doctor', header: 'Doctor', cell: (r) => <span className="text-sm">{(r.doctor as { name?: string })?.name ?? '—'}</span>, hideOnMobile: true },
          { key: 'department', header: 'Department', cell: (r) => <span className="text-sm">{(r.department as { name?: string })?.name ?? '—'}</span>, hideOnMobile: true },
          { key: 'status', header: 'Status', cell: (r) => <StatusBadge status={String(r.status ?? '—')} /> },
        ],
        csvColumns: ['appointmentNo', 'date', 'patient', 'doctor', 'department', 'status'],
      }
    case 'revenue':
      return {
        columns: [
          { key: 'invoiceNo', header: 'Invoice No', cell: (r) => <span className="font-mono text-xs">{String(r.invoiceNo ?? '—')}</span> },
          { key: 'date', header: 'Date', cell: (r) => <span className="text-sm">{fmtDate(r.date as string)}</span>, hideOnMobile: true },
          { key: 'patient', header: 'Patient', cell: (r) => <span className="text-sm font-medium">{String(r.patient ?? '—')}</span> },
          { key: 'subtotal', header: 'Subtotal', cell: (r) => <span className="tabular-nums">{fmtCurrency(Number(r.subtotal ?? 0))}</span>, hideOnMobile: true, className: 'text-right' },
          { key: 'discount', header: 'Disc.', cell: (r) => <span className="tabular-nums text-muted-foreground">{fmtCurrency(Number(r.discount ?? 0))}</span>, hideOnMobile: true, className: 'text-right' },
          { key: 'total', header: 'Total', cell: (r) => <span className="font-medium tabular-nums">{fmtCurrency(Number(r.total ?? 0))}</span>, className: 'text-right' },
          { key: 'paid', header: 'Paid', cell: (r) => <span className="tabular-nums text-emerald-600 dark:text-emerald-400">{fmtCurrency(Number(r.paid ?? 0))}</span>, hideOnMobile: true, className: 'text-right' },
          { key: 'balance', header: 'Balance', cell: (r) => <span className="tabular-nums text-rose-600 dark:text-rose-400">{fmtCurrency(Number(r.balance ?? 0))}</span>, hideOnMobile: true, className: 'text-right' },
          { key: 'status', header: 'Status', cell: (r) => <StatusBadge status={String(r.status ?? '—')} /> },
        ],
        csvColumns: ['invoiceNo', 'date', 'patient', 'subtotal', 'discount', 'total', 'paid', 'balance', 'status'],
      }
    case 'pharmacy':
      return {
        columns: [
          { key: 'medicineNo', header: 'Med No', cell: (r) => <span className="font-mono text-xs">{String(r.medicineNo ?? '—')}</span> },
          { key: 'name', header: 'Name', cell: (r) => <span className="font-medium">{String(r.name ?? '—')}</span> },
          { key: 'category', header: 'Category', cell: (r) => <Badge variant="outline" className="font-normal">{String(r.category ?? '—')}</Badge>, hideOnMobile: true },
          { key: 'quantity', header: 'Qty', cell: (r) => <StockPill qty={Number(r.quantity ?? 0)} min={Number(r.minStock ?? 0)} />, className: 'text-right' },
          { key: 'salePrice', header: 'Sale Price', cell: (r) => <span className="tabular-nums">{fmtCurrency(Number(r.salePrice ?? 0))}</span>, hideOnMobile: true, className: 'text-right' },
          { key: 'stockValue', header: 'Stock Value', cell: (r) => <span className="tabular-nums">{fmtCurrency(Number(r.stockValue ?? 0))}</span>, hideOnMobile: true, className: 'text-right' },
          { key: 'expiry', header: 'Expiry', cell: (r) => <ExpiryPill date={r.expiryDate as string | null} status={String(r.expiryStatus ?? 'ok')} /> },
          { key: 'supplier', header: 'Supplier', cell: (r) => <span className="text-sm">{String(r.supplier ?? '—')}</span>, hideOnMobile: true },
        ],
        csvColumns: ['medicineNo', 'name', 'category', 'quantity', 'minStock', 'salePrice', 'stockValue', 'expiryDate', 'supplier'],
      }
    case 'laboratory':
      return {
        columns: [
          { key: 'testNo', header: 'Test No', cell: (r) => <span className="font-mono text-xs">{String(r.testNo ?? '—')}</span> },
          { key: 'testName', header: 'Test', cell: (r) => <span className="font-medium">{String(r.testName ?? '—')}</span> },
          { key: 'patient', header: 'Patient', cell: (r) => <span className="text-sm">{(r.patient as { fullName?: string })?.fullName ?? '—'}</span>, hideOnMobile: true },
          { key: 'doctor', header: 'Doctor', cell: (r) => <span className="text-sm">{(r.doctor as { name?: string })?.name ?? '—'}</span>, hideOnMobile: true },
          { key: 'date', header: 'Date', cell: (r) => <span className="text-sm">{fmtDate(r.date as string)}</span>, hideOnMobile: true },
          { key: 'cost', header: 'Cost', cell: (r) => <span className="tabular-nums">{fmtCurrency(Number(r.cost ?? 0))}</span>, className: 'text-right' },
          { key: 'status', header: 'Status', cell: (r) => <StatusBadge status={String(r.status ?? '—')} /> },
        ],
        csvColumns: ['testNo', 'testName', 'patient', 'doctor', 'date', 'cost', 'status'],
      }
    case 'admission':
      return {
        columns: [
          { key: 'admissionNo', header: 'Adm No', cell: (r) => <span className="font-mono text-xs">{String(r.admissionNo ?? '—')}</span> },
          { key: 'patient', header: 'Patient', cell: (r) => <span className="font-medium">{(r.patient as { fullName?: string })?.fullName ?? '—'}</span> },
          { key: 'doctor', header: 'Doctor', cell: (r) => <span className="text-sm">{(r.doctor as { name?: string })?.name ?? '—'}</span>, hideOnMobile: true },
          { key: 'bed', header: 'Bed / Room', cell: (r) => {
            const bed = r.bed as { bedNo?: string; room?: { roomNo?: string; roomType?: string } } | undefined
            return <span className="text-sm">{bed?.bedNo ?? '—'} · {bed?.room?.roomNo ?? '—'}</span>
          }, hideOnMobile: true },
          { key: 'admissionDate', header: 'Admitted', cell: (r) => <span className="text-sm">{fmtDate(r.admissionDate as string)}</span>, hideOnMobile: true },
          { key: 'diagnosis', header: 'Diagnosis', cell: (r) => <span className="text-sm text-muted-foreground">{String(r.diagnosis ?? '—')}</span>, hideOnMobile: true },
          { key: 'status', header: 'Status', cell: (r) => <StatusBadge status={String(r.status ?? '—')} /> },
        ],
        csvColumns: ['admissionNo', 'patient', 'doctor', 'bed', 'admissionDate', 'diagnosis', 'status'],
      }
    case 'bed':
      return {
        columns: [
          { key: 'bedNo', header: 'Bed No', cell: (r) => <span className="font-mono text-xs">{String(r.bedNo ?? '—')}</span> },
          { key: 'room', header: 'Room', cell: (r) => <span className="text-sm">{(r.room as { roomNo?: string })?.roomNo ?? '—'}</span> },
          { key: 'roomType', header: 'Room Type', cell: (r) => <Badge variant="outline" className="font-normal">{(r.room as { roomType?: string })?.roomType ?? '—'}</Badge>, hideOnMobile: true },
          { key: 'floor', header: 'Floor', cell: (r) => <span className="text-sm">{(r.room as { floor?: string })?.floor ?? '—'}</span>, hideOnMobile: true },
          { key: 'status', header: 'Status', cell: (r) => <StatusBadge status={String(r.status ?? '—')} /> },
        ],
        csvColumns: ['bedNo', 'room', 'roomType', 'floor', 'status'],
      }
    case 'doctor':
      return {
        columns: [
          { key: 'doctorNo', header: 'Doc No', cell: (r) => <span className="font-mono text-xs">{String(r.doctorNo ?? '—')}</span> },
          { key: 'name', header: 'Name', cell: (r) => <span className="font-medium">{String(r.name ?? '—')}</span> },
          { key: 'specialization', header: 'Specialization', cell: (r) => <span className="text-sm">{String(r.specialization ?? '—')}</span>, hideOnMobile: true },
          { key: 'department', header: 'Department', cell: (r) => <span className="text-sm">{String(r.department ?? '—')}</span>, hideOnMobile: true },
          { key: 'experience', header: 'Exp (yrs)', cell: (r) => <span className="tabular-nums">{Number(r.experienceYears ?? 0)}</span>, hideOnMobile: true, className: 'text-right' },
          { key: 'fee', header: 'Fee', cell: (r) => <span className="tabular-nums">{fmtCurrency(Number(r.consultationFee ?? 0))}</span>, hideOnMobile: true, className: 'text-right' },
          { key: 'appts', header: 'Appts', cell: (r) => <span className="tabular-nums">{Number(r.appointments ?? 0)}</span>, hideOnMobile: true, className: 'text-right' },
          { key: 'adms', header: 'Adms', cell: (r) => <span className="tabular-nums">{Number(r.admissions ?? 0)}</span>, hideOnMobile: true, className: 'text-right' },
          { key: 'status', header: 'Status', cell: (r) => <StatusBadge status={String(r.status ?? '—')} /> },
        ],
        csvColumns: ['doctorNo', 'name', 'specialization', 'department', 'qualification', 'experienceYears', 'consultationFee', 'appointments', 'admissions', 'status'],
      }
    default:
      return { columns: [], csvColumns: [] }
  }
}

function StockPill({ qty, min }: { qty: number; min: number }) {
  const out = qty <= 0
  const low = qty > 0 && qty <= min
  const cls = out
    ? 'text-rose-600 dark:text-rose-400'
    : low
      ? 'text-amber-600 dark:text-amber-400'
      : 'text-foreground'
  return (
    <span className={cn('inline-flex items-center gap-1.5 tabular-nums', cls)}>
      {qty}
      {(out || low) && <span className="size-1.5 rounded-full bg-current" />}
    </span>
  )
}

function ExpiryPill({ date, status }: { date: string | null; status: string }) {
  const tone = status === 'expired'
    ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
    : status === 'soon'
      ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
      : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
  const label = status === 'expired' ? 'Expired' : status === 'soon' ? 'Soon' : 'OK'
  return (
    <div className="flex flex-col gap-0.5">
      <span className="text-sm">{fmtDate(date)}</span>
      <Badge variant="outline" className={cn('w-fit text-[10px] font-medium', tone)}>{label}</Badge>
    </div>
  )
}
