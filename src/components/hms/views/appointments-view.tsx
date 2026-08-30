'use client'

import { useMemo, useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { apiFetch } from '@/lib/api'
import type { Appointment, Patient, Doctor, Department } from '@/lib/types'
import { fmtDate, fmtDateInput } from '@/lib/format'
import { PageHeader } from '@/components/hms/page-header'
import { DataTable, type Column } from '@/components/hms/data-table'
import { StatusBadge } from '@/components/hms/status-badge'
import { StatCard } from '@/components/hms/stat-card'
import { ColorAvatar, InfoRow, SectionCard } from '@/components/hms/ui-bits'
import { ConfirmDialog } from '@/components/hms/confirm-dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  Plus, Pencil, Trash2, CalendarDays, Clock, BadgeCheck, CheckCircle2,
  MoreHorizontal, Check, X, Printer, Stethoscope, CalendarClock,
} from 'lucide-react'
import { toast } from 'sonner'

const TIME_SLOTS = ['09:00', '09:30', '10:00', '10:30', '11:00', '11:30', '12:00', '14:00', '14:30', '15:00', '15:30', '16:00']
const STATUSES = ['Pending', 'Confirmed', 'Completed', 'Cancelled']

interface ApptForm {
  patientId: string
  doctorId: string
  departmentId: string
  date: string
  time: string
  reason: string
  notes: string
  status: string
}

const EMPTY_FORM: ApptForm = {
  patientId: '',
  doctorId: '',
  departmentId: '',
  date: '',
  time: '',
  reason: '',
  notes: '',
  status: 'Pending',
}

function todayStr() {
  return fmtDateInput(new Date())
}

export function AppointmentsView() {
  const qc = useQueryClient()
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Appointment | null>(null)
  const [form, setForm] = useState<ApptForm>(EMPTY_FORM)
  const [deleteId, setDeleteId] = useState<string | null>(null)
  const [detailId, setDetailId] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [filters, setFilters] = useState({ status: '', doctorId: '', departmentId: '', date: '' })

  const { data: appointments = [], isLoading } = useQuery({
    queryKey: ['appointments', search, filters],
    queryFn: () => {
      const params = new URLSearchParams()
      if (search) params.set('q', search)
      if (filters.status) params.set('status', filters.status)
      if (filters.doctorId) params.set('doctorId', filters.doctorId)
      if (filters.departmentId) params.set('departmentId', filters.departmentId)
      if (filters.date) params.set('date', filters.date)
      const qs = params.toString()
      return apiFetch<Appointment[]>(`/api/appointments${qs ? `?${qs}` : ''}`)
    },
  })

  const { data: patients = [] } = useQuery({
    queryKey: ['patients-list'],
    queryFn: () => apiFetch<Patient[]>('/api/patients'),
  })
  const { data: doctors = [] } = useQuery({
    queryKey: ['doctors-list'],
    queryFn: () => apiFetch<Doctor[]>('/api/doctors'),
  })
  const { data: departments = [] } = useQuery({
    queryKey: ['departments-list'],
    queryFn: () => apiFetch<Department[]>('/api/departments'),
  })

  const createMut = useMutation({
    mutationFn: (data: ApptForm) => apiFetch('/api/appointments', { method: 'POST', json: data }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['appointments'] })
      qc.invalidateQueries({ queryKey: ['dashboard'] })
      toast.success('Appointment booked successfully.')
      setFormOpen(false)
    },
    onError: (e: Error) => toast.error(e.message),
  })
  const updateMut = useMutation({
    mutationFn: (data: ApptForm) => apiFetch(`/api/appointments/${editing?.id}`, { method: 'PATCH', json: data }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['appointments'] })
      qc.invalidateQueries({ queryKey: ['dashboard'] })
      toast.success('Appointment updated successfully.')
      setFormOpen(false)
    },
    onError: (e: Error) => toast.error(e.message),
  })
  const deleteMut = useMutation({
    mutationFn: (id: string) => apiFetch(`/api/appointments/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['appointments'] })
      qc.invalidateQueries({ queryKey: ['dashboard'] })
      toast.success('Appointment deleted.')
      setDeleteId(null)
    },
    onError: (e: Error) => toast.error(e.message),
  })
  const statusMut = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      apiFetch(`/api/appointments/${id}`, { method: 'PATCH', json: { status } }),
    onSuccess: (_data, vars) => {
      qc.invalidateQueries({ queryKey: ['appointments'] })
      qc.invalidateQueries({ queryKey: ['dashboard'] })
      toast.success(`Appointment marked as ${vars.status}.`)
      setDetailId(null)
    },
    onError: (e: Error) => toast.error(e.message),
  })

  const stats = useMemo(() => {
    const today = todayStr()
    const isToday = (a: Appointment) => fmtDateInput(a.date) === today
    return {
      today: appointments.filter(isToday).length,
      pending: appointments.filter((a) => a.status === 'Pending').length,
      confirmed: appointments.filter((a) => a.status === 'Confirmed').length,
      completed: appointments.filter((a) => a.status === 'Completed').length,
    }
  }, [appointments])

  const openCreate = () => {
    setEditing(null)
    setForm({ ...EMPTY_FORM, date: todayStr() })
    setFormOpen(true)
  }
  const openEdit = (a: Appointment) => {
    setEditing(a)
    setForm({
      patientId: a.patientId,
      doctorId: a.doctorId,
      departmentId: a.departmentId || '',
      date: fmtDateInput(a.date),
      time: a.time,
      reason: a.reason || '',
      notes: a.notes || '',
      status: a.status,
    })
    setFormOpen(true)
  }

  const onDoctorChange = (doctorId: string) => {
    const doc = doctors.find((d) => d.id === doctorId)
    setForm((f) => ({
      ...f,
      doctorId,
      departmentId: f.departmentId || doc?.departmentId || '',
    }))
  }

  const submit = () => {
    if (!form.patientId) { toast.error('Please select a patient.'); return }
    if (!form.doctorId) { toast.error('Please select a doctor.'); return }
    if (!form.date) { toast.error('Appointment date is required.'); return }
    if (!form.time) { toast.error('Please select a time slot.'); return }
    if (form.date < todayStr()) {
      toast.warning('Booking an appointment in the past — please verify the date.')
    }
    if (editing) updateMut.mutate(form)
    else createMut.mutate(form)
  }

  const detailAppt = appointments.find((a) => a.id === detailId) || null

  const columns: Column<Appointment>[] = [
    {
      key: 'appt',
      header: 'Appointment',
      cell: (a) => (
        <div className="min-w-0">
          <p className="truncate font-medium">{a.appointmentNo}</p>
          <p className="truncate text-xs text-muted-foreground">{a.reason || 'No reason provided'}</p>
        </div>
      ),
    },
    {
      key: 'patient',
      header: 'Patient',
      cell: (a) => (
        <div className="flex items-center gap-3">
          <ColorAvatar name={a.patient?.fullName || '?'} color="#0ea5a4" size="sm" />
          <div className="min-w-0">
            <p className="truncate font-medium">{a.patient?.fullName || 'Unknown'}</p>
            <p className="text-xs text-muted-foreground">{a.patient?.patientNo || '—'}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'doctor',
      header: 'Doctor',
      cell: (a) => (
        <div className="min-w-0">
          <p className="truncate text-sm font-medium">{a.doctor?.name || '—'}</p>
          <p className="truncate text-xs text-muted-foreground">{a.doctor?.specialization || ''}</p>
        </div>
      ),
      hideOnMobile: true,
    },
    {
      key: 'datetime',
      header: 'Date / Time',
      cell: (a) => (
        <div className="text-sm">
          <p className="font-medium">{fmtDate(a.date)}</p>
          <p className="text-xs text-muted-foreground">{a.time}</p>
        </div>
      ),
      hideOnMobile: true,
    },
    {
      key: 'dept',
      header: 'Department',
      cell: (a) => <span className="text-sm">{a.department?.name || '—'}</span>,
      hideOnMobile: true,
    },
    { key: 'status', header: 'Status', cell: (a) => <StatusBadge status={a.status} /> },
    {
      key: 'actions',
      header: '',
      className: 'text-right',
      cell: (a) => (
        <div className="flex justify-end" onClick={(e) => e.stopPropagation()}>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="size-8" aria-label="Appointment actions">
                <MoreHorizontal className="size-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-44">
              {a.status === 'Pending' && (
                <DropdownMenuItem onClick={() => statusMut.mutate({ id: a.id, status: 'Confirmed' })}>
                  <Check className="mr-2 size-4" /> Confirm
                </DropdownMenuItem>
              )}
              {a.status === 'Confirmed' && (
                <DropdownMenuItem onClick={() => statusMut.mutate({ id: a.id, status: 'Completed' })}>
                  <CheckCircle2 className="mr-2 size-4" /> Mark Completed
                </DropdownMenuItem>
              )}
              {a.status !== 'Cancelled' && a.status !== 'Completed' && (
                <DropdownMenuItem onClick={() => statusMut.mutate({ id: a.id, status: 'Cancelled' })}>
                  <X className="mr-2 size-4" /> Cancel
                </DropdownMenuItem>
              )}
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => openEdit(a)}>
                <Pencil className="mr-2 size-4" /> Edit
              </DropdownMenuItem>
              <DropdownMenuItem className="text-rose-600 focus:text-rose-700" onClick={() => setDeleteId(a.id)}>
                <Trash2 className="mr-2 size-4" /> Delete
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      ),
    },
  ]

  const hasActiveFilters = !!(filters.status || filters.doctorId || filters.departmentId || filters.date || search)

  return (
    <div className="space-y-5">
      <PageHeader
        title="Appointments"
        description={`${appointments.length} appointment${appointments.length !== 1 ? 's' : ''} scheduled`}
        breadcrumb={[{ label: 'Home' }, { label: 'Appointments' }]}
        actions={<Button onClick={openCreate}><Plus className="mr-1.5 size-4" /> Book Appointment</Button>}
      />

      {/* Stats */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Today's Appointments"
          value={stats.today}
          icon={CalendarDays}
          tone="teal"
          hint={`of ${appointments.length} total`}
        />
        <StatCard
          title="Pending"
          value={stats.pending}
          icon={Clock}
          tone="amber"
          onClick={() => setFilters((f) => ({ ...f, status: f.status === 'Pending' ? '' : 'Pending' }))}
        />
        <StatCard
          title="Confirmed"
          value={stats.confirmed}
          icon={BadgeCheck}
          tone="sky"
          onClick={() => setFilters((f) => ({ ...f, status: f.status === 'Confirmed' ? '' : 'Confirmed' }))}
        />
        <StatCard
          title="Completed"
          value={stats.completed}
          icon={CheckCircle2}
          tone="emerald"
          onClick={() => setFilters((f) => ({ ...f, status: f.status === 'Completed' ? '' : 'Completed' }))}
        />
      </div>

      <DataTable
        columns={columns}
        rows={appointments}
        loading={isLoading}
        rowKey={(a) => a.id}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search by patient, ID, reason…"
        emptyTitle="No appointments found"
        emptyDescription="Book a new appointment to get started."
        onRowClick={(a) => setDetailId(a.id)}
        filters={
          <>
            <Select value={filters.status || 'all'} onValueChange={(v) => setFilters((f) => ({ ...f, status: v === 'all' ? '' : v }))}>
              <SelectTrigger className="h-9 w-[130px]"><SelectValue placeholder="Status" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                {STATUSES.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={filters.doctorId || 'all'} onValueChange={(v) => setFilters((f) => ({ ...f, doctorId: v === 'all' ? '' : v }))}>
              <SelectTrigger className="h-9 w-[160px]"><SelectValue placeholder="Doctor" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Doctors</SelectItem>
                {doctors.map((d) => <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={filters.departmentId || 'all'} onValueChange={(v) => setFilters((f) => ({ ...f, departmentId: v === 'all' ? '' : v }))}>
              <SelectTrigger className="h-9 w-[160px]"><SelectValue placeholder="Department" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Depts</SelectItem>
                {departments.map((d) => <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>)}
              </SelectContent>
            </Select>
            <Input
              type="date"
              className="h-9 w-[160px]"
              value={filters.date}
              onChange={(e) => setFilters((f) => ({ ...f, date: e.target.value }))}
            />
            {hasActiveFilters && (
              <Button
                variant="ghost"
                size="sm"
                className="h-9"
                onClick={() => { setFilters({ status: '', doctorId: '', departmentId: '', date: '' }); setSearch('') }}
              >
                Reset
              </Button>
            )}
          </>
        }
      />

      {/* Book / Edit Dialog */}
      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit Appointment' : 'Book New Appointment'}</DialogTitle>
            <DialogDescription>
              {editing ? 'Update the appointment details below.' : 'Fill in the details to schedule a new appointment.'}
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-2 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Patient *</Label>
              <Select value={form.patientId || 'none'} onValueChange={(v) => setForm((f) => ({ ...f, patientId: v === 'none' ? '' : v }))}>
                <SelectTrigger><SelectValue placeholder="Select patient" /></SelectTrigger>
                <SelectContent className="max-h-72">
                  <SelectItem value="none">— Select Patient —</SelectItem>
                  {patients.map((p) => (
                    <SelectItem key={p.id} value={p.id}>{p.fullName} · {p.patientNo}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Doctor *</Label>
              <Select value={form.doctorId || 'none'} onValueChange={onDoctorChange}>
                <SelectTrigger><SelectValue placeholder="Select doctor" /></SelectTrigger>
                <SelectContent className="max-h-72">
                  <SelectItem value="none">— Select Doctor —</SelectItem>
                  {doctors.map((d) => (
                    <SelectItem key={d.id} value={d.id}>{d.name} · {d.specialization || 'General'}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Department</Label>
              <Select value={form.departmentId || 'none'} onValueChange={(v) => setForm((f) => ({ ...f, departmentId: v === 'none' ? '' : v }))}>
                <SelectTrigger><SelectValue placeholder="Select department" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">— None —</SelectItem>
                  {departments.map((d) => <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <SelectField label="Time *" value={form.time} onChange={(v) => setForm((f) => ({ ...f, time: v }))} options={TIME_SLOTS} />
            <div className="space-y-1.5">
              <Label>Date *</Label>
              <Input type="date" value={form.date} onChange={(e) => setForm((f) => ({ ...f, date: e.target.value }))} />
            </div>
            <SelectField label="Status" value={form.status} onChange={(v) => setForm((f) => ({ ...f, status: v }))} options={STATUSES} />
            <div className="space-y-1.5 sm:col-span-2">
              <Label>Reason</Label>
              <Input value={form.reason} onChange={(e) => setForm((f) => ({ ...f, reason: e.target.value }))} placeholder="Fever, routine checkup, follow-up…" />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label>Notes</Label>
              <Textarea rows={2} value={form.notes} onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))} placeholder="Additional notes for the doctor or front desk" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setFormOpen(false)}>Cancel</Button>
            <Button onClick={submit} disabled={createMut.isPending || updateMut.isPending}>
              {editing ? 'Save Changes' : 'Book Appointment'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete confirm */}
      <ConfirmDialog
        open={!!deleteId}
        onOpenChange={(v) => !v && setDeleteId(null)}
        title="Delete Appointment"
        description="This will permanently remove the appointment record. This action cannot be undone."
        confirmLabel="Delete"
        onConfirm={() => { if (deleteId) deleteMut.mutate(deleteId) }}
      />

      {/* Detail dialog */}
      <Dialog open={!!detailId} onOpenChange={(v) => !v && setDetailId(null)}>
        <DialogContent className="max-h-[92vh] max-w-2xl overflow-y-auto">
          {detailAppt && (
            <AppointmentDetail
              appt={detailAppt}
              onClose={() => setDetailId(null)}
              onStatus={(status) => statusMut.mutate({ id: detailAppt.id, status })}
              onEdit={() => { setDetailId(null); openEdit(detailAppt) }}
              statusLoading={statusMut.isPending}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}

/* ---------------------------- Appointment Detail -------------------------- */

function AppointmentDetail({
  appt,
  onClose,
  onStatus,
  onEdit,
  statusLoading,
}: {
  appt: Appointment
  onClose: () => void
  onStatus: (status: string) => void
  onEdit: () => void
  statusLoading: boolean
}) {
  return (
    <div className="print-container">
      {/* Scoped print styles: hide everything except this printable area */}
      <style>{`@media print {
        body * { visibility: hidden !important; }
        .print-container, .print-container * { visibility: visible !important; }
        .print-container { position: absolute !important; left: 0 !important; top: 0 !important; width: 100% !important; max-width: none !important; max-height: none !important; margin: 0 !important; padding: 0 !important; overflow: visible !important; transform: none !important; }
        .no-print { display: none !important; }
        @page { margin: 16mm; }
      }`}</style>

      <DialogHeader className="no-print">
        <DialogTitle className="flex items-center gap-2">
          <CalendarDays className="size-5" /> Appointment Detail
        </DialogTitle>
        <DialogDescription>
          Review the appointment below. Use the actions to update status or print a slip.
        </DialogDescription>
      </DialogHeader>

      <PrintableAppointment appt={appt} />

      <div className="mt-4 space-y-4 no-print">
        <StatusTimeline status={appt.status} />

        <div className="flex flex-wrap justify-end gap-2">
          {appt.status === 'Pending' && (
            <Button size="sm" onClick={() => onStatus('Confirmed')} disabled={statusLoading}>
              <Check className="mr-1.5 size-4" /> Confirm
            </Button>
          )}
          {appt.status === 'Confirmed' && (
            <Button size="sm" onClick={() => onStatus('Completed')} disabled={statusLoading}>
              <CheckCircle2 className="mr-1.5 size-4" /> Mark Completed
            </Button>
          )}
          {appt.status !== 'Cancelled' && appt.status !== 'Completed' && (
            <Button size="sm" variant="outline" className="text-rose-600 hover:text-rose-700" onClick={() => onStatus('Cancelled')} disabled={statusLoading}>
              <X className="mr-1.5 size-4" /> Cancel
            </Button>
          )}
          <Button size="sm" variant="outline" onClick={onEdit}><Pencil className="mr-1.5 size-4" /> Edit</Button>
          <Button size="sm" variant="outline" onClick={() => window.print()}><Printer className="mr-1.5 size-4" /> Print Slip</Button>
          <Button size="sm" variant="ghost" onClick={onClose}>Close</Button>
        </div>
      </div>
    </div>
  )
}

function StatusTimeline({ status }: { status: string }) {
  const steps = [
    { key: 'Pending', label: 'Booked', icon: CalendarClock },
    { key: 'Confirmed', label: 'Confirmed', icon: BadgeCheck },
    { key: 'Completed', label: 'Completed', icon: CheckCircle2 },
  ]
  const currentIndex = steps.findIndex((s) => s.key === status)
  const isCancelled = status === 'Cancelled'

  if (isCancelled) {
    return (
      <div className="flex items-center gap-3 rounded-lg border border-rose-200 bg-rose-50 p-3 text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-300">
        <X className="size-5" />
        <div>
          <p className="text-sm font-semibold">Appointment Cancelled</p>
          <p className="text-xs">This appointment is no longer active. Re-book or edit if needed.</p>
        </div>
      </div>
    )
  }

  return (
    <div className="flex items-center justify-between gap-2 rounded-lg border bg-muted/30 p-4">
      {steps.map((s, i) => {
        const Icon = s.icon
        const done = i < currentIndex
        const active = i === currentIndex
        return (
          <div key={s.key} className="flex flex-1 items-center">
            <div className="flex flex-col items-center gap-1.5">
              <div
                className={`flex size-9 items-center justify-center rounded-full border-2 transition-colors ${
                  active
                    ? 'border-primary bg-primary text-primary-foreground'
                    : done
                      ? 'border-emerald-500 bg-emerald-500 text-white'
                      : 'border-muted-foreground/30 bg-background text-muted-foreground'
                }`}
              >
                <Icon className="size-4" />
              </div>
              <span className={`text-xs font-medium ${active ? 'text-primary' : done ? 'text-emerald-600 dark:text-emerald-400' : 'text-muted-foreground'}`}>
                {s.label}
              </span>
            </div>
            {i < steps.length - 1 && (
              <div className={`mx-2 h-0.5 flex-1 ${i < currentIndex ? 'bg-emerald-500' : 'bg-muted-foreground/20'}`} />
            )}
          </div>
        )
      })}
    </div>
  )
}

function PrintableAppointment({ appt }: { appt: Appointment }) {
  return (
    <div className="bg-white p-2 text-black">
      {/* Hospital header */}
      <div className="flex items-start justify-between border-b-2 border-teal-600 pb-4">
        <div>
          <h1 className="text-2xl font-bold text-teal-700">CarePlus Medical Center</h1>
          <p className="text-sm text-gray-600">123 Healthcare Avenue, Islamabad, Pakistan</p>
          <p className="text-sm text-gray-600">Phone: +92 51 2345678 · Email: info@careplus.pk</p>
        </div>
        <div className="text-right">
          <h2 className="text-xl font-bold uppercase tracking-wide text-teal-700">Appointment Slip</h2>
          <p className="font-mono text-sm font-semibold">{appt.appointmentNo}</p>
          <p className="text-sm text-gray-600">Booked: {fmtDate(appt.createdAt)}</p>
        </div>
      </div>

      {/* Patient / Doctor */}
      <div className="grid grid-cols-2 gap-4 py-4 text-sm">
        <div>
          <p className="mb-1 text-xs font-semibold uppercase text-gray-500">Patient</p>
          <p className="font-semibold">{appt.patient?.fullName || '—'}</p>
          <p className="text-gray-700">{appt.patient?.patientNo || ''}</p>
          {appt.patient?.phone ? <p className="text-gray-700">{appt.patient.phone}</p> : null}
        </div>
        <div className="text-right">
          <p className="mb-1 text-xs font-semibold uppercase text-gray-500">Attending Doctor</p>
          <p className="font-semibold">{appt.doctor?.name || '—'}</p>
          {appt.doctor?.specialization ? <p className="text-gray-600">{appt.doctor.specialization}</p> : null}
          {appt.department?.name ? <p className="text-gray-600">{appt.department.name}</p> : null}
        </div>
      </div>

      {/* Appointment details */}
      <div className="overflow-hidden rounded border">
        <table className="w-full text-sm">
          <tbody>
            <tr className="border-b bg-teal-50">
              <td className="w-1/3 px-3 py-2 font-semibold text-gray-600">Date</td>
              <td className="px-3 py-2 font-medium">{fmtDate(appt.date)}</td>
            </tr>
            <tr className="border-b">
              <td className="px-3 py-2 font-semibold text-gray-600">Time</td>
              <td className="px-3 py-2 font-medium">{appt.time}</td>
            </tr>
            <tr className="border-b">
              <td className="px-3 py-2 font-semibold text-gray-600">Department</td>
              <td className="px-3 py-2 font-medium">{appt.department?.name || '—'}</td>
            </tr>
            <tr className="border-b">
              <td className="px-3 py-2 font-semibold text-gray-600">Reason</td>
              <td className="px-3 py-2">{appt.reason || '—'}</td>
            </tr>
            <tr className="border-b">
              <td className="px-3 py-2 font-semibold text-gray-600">Status</td>
              <td className="px-3 py-2 font-semibold uppercase">{appt.status}</td>
            </tr>
            {appt.notes ? (
              <tr>
                <td className="px-3 py-2 align-top font-semibold text-gray-600">Notes</td>
                <td className="px-3 py-2 whitespace-pre-wrap">{appt.notes}</td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>

      {/* Footer */}
      <div className="mt-8 flex items-end justify-between border-t pt-6 text-sm">
        <div>
          <p className="font-medium text-gray-700">Please arrive 15 minutes before your scheduled time.</p>
          <p className="mt-0.5 text-xs text-gray-500">Bring your CNIC and previous medical records if available.</p>
        </div>
        <div className="text-right">
          <div className="mb-1 w-40 border-t border-gray-400" />
          <p className="text-xs text-gray-600">Authorized Signature</p>
        </div>
      </div>
    </div>
  )
}

/* -------------------------------- Helpers -------------------------------- */

function SelectField({ label, value, onChange, options }: { label: string; value: string; onChange: (v: string) => void; options: string[] }) {
  return (
    <div className="space-y-1.5">
      <Label>{label}</Label>
      <Select value={value || 'none'} onValueChange={(v) => onChange(v === 'none' ? '' : v)}>
        <SelectTrigger><SelectValue placeholder="Select…" /></SelectTrigger>
        <SelectContent>
          <SelectItem value="none">— Select —</SelectItem>
          {options.map((o) => <SelectItem key={o} value={o}>{o}</SelectItem>)}
        </SelectContent>
      </Select>
    </div>
  )
}
