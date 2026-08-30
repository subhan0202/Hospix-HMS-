'use client'

import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { apiFetch } from '@/lib/api'
import type { Doctor, Department } from '@/lib/types'
import { fmtCurrency, fmtDate } from '@/lib/format'
import { useNav } from '@/store/app-store'
import { PageHeader } from '@/components/hms/page-header'
import { DataTable, type Column } from '@/components/hms/data-table'
import { StatusBadge } from '@/components/hms/status-badge'
import { ColorAvatar, InfoRow, SectionCard } from '@/components/hms/ui-bits'
import { ConfirmDialog } from '@/components/hms/confirm-dialog'
import { EmptyState } from '@/components/hms/empty-state'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Plus, Pencil, Trash2, ArrowLeft, Phone, Mail, MapPin, Printer, CalendarClock, Receipt } from 'lucide-react'
import { toast } from 'sonner'

const PROFILE_COLORS = ['#0ea5a4', '#6366f1', '#ec4899', '#f59e0b', '#10b981', '#8b5cf6', '#ef4444', '#14b8a6', '#f97316']

const EMPTY: Record<string, string> = {
  name: '',
  profileColor: '#0ea5a4',
  specialization: '',
  departmentId: '',
  qualification: '',
  experienceYears: '',
  phone: '',
  email: '',
  address: '',
  consultationFee: '',
  availableDays: '',
  availableTime: '',
  status: 'Active',
}

export function DoctorsView() {
  const qc = useQueryClient()
  const { selectedDoctorId, selectDoctor } = useNav()
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Doctor | null>(null)
  const [form, setForm] = useState<Record<string, string>>(EMPTY)
  const [deleteId, setDeleteId] = useState<string | null>(null)
  const [filters, setFilters] = useState({ status: '', departmentId: '' })

  const { data: doctors = [], isLoading } = useQuery({
    queryKey: ['doctors', filters],
    queryFn: () => {
      const params = new URLSearchParams()
      if (filters.status) params.set('status', filters.status)
      if (filters.departmentId) params.set('departmentId', filters.departmentId)
      const qs = params.toString()
      return apiFetch<Doctor[]>(`/api/doctors${qs ? `?${qs}` : ''}`)
    },
  })
  const { data: departments = [] } = useQuery({
    queryKey: ['departments-list'],
    queryFn: () => apiFetch<Department[]>('/api/departments'),
  })

  const createMut = useMutation({
    mutationFn: (data: Record<string, string>) => apiFetch('/api/doctors', { method: 'POST', json: data }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['doctors'] })
      qc.invalidateQueries({ queryKey: ['dashboard'] })
      toast.success('Doctor added successfully.')
      setFormOpen(false)
    },
    onError: (e: Error) => toast.error(e.message),
  })
  const updateMut = useMutation({
    mutationFn: (data: Record<string, string>) => apiFetch(`/api/doctors/${editing?.id}`, { method: 'PUT', json: data }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['doctors'] })
      qc.invalidateQueries({ queryKey: ['dashboard'] })
      toast.success('Doctor updated successfully.')
      setFormOpen(false)
    },
    onError: (e: Error) => toast.error(e.message),
  })
  const deleteMut = useMutation({
    mutationFn: (id: string) => apiFetch(`/api/doctors/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['doctors'] })
      qc.invalidateQueries({ queryKey: ['dashboard'] })
      toast.success('Doctor deleted.')
      setDeleteId(null)
    },
    onError: (e: Error) => toast.error(e.message),
  })

  const openCreate = () => { setEditing(null); setForm(EMPTY); setFormOpen(true) }
  const openEdit = (d: Doctor) => {
    setEditing(d)
    setForm({
      name: d.name,
      profileColor: d.profileColor || '#0ea5a4',
      specialization: d.specialization || '',
      departmentId: d.departmentId || '',
      qualification: d.qualification || '',
      experienceYears: String(d.experienceYears ?? ''),
      phone: d.phone || '',
      email: d.email || '',
      address: d.address || '',
      consultationFee: String(d.consultationFee ?? ''),
      availableDays: d.availableDays || '',
      availableTime: d.availableTime || '',
      status: d.status || 'Active',
    })
    setFormOpen(true)
  }
  const submit = () => {
    if (form.name.trim().length < 3) { toast.error('Doctor name must be at least 3 characters.'); return }
    if (form.experienceYears && Number(form.experienceYears) < 0) { toast.error('Experience cannot be negative.'); return }
    if (form.consultationFee && Number(form.consultationFee) < 0) { toast.error('Consultation fee cannot be negative.'); return }
    if (editing) updateMut.mutate(form)
    else createMut.mutate(form)
  }

  if (selectedDoctorId) {
    return <DoctorDetail id={selectedDoctorId} onBack={() => selectDoctor(null)} />
  }

  const columns: Column<Doctor>[] = [
    {
      key: 'doctor', header: 'Doctor', cell: (d) => (
        <button onClick={() => selectDoctor(d.id)} className="flex items-center gap-3 text-left">
          <ColorAvatar name={d.name} color={d.profileColor} size="sm" />
          <div className="min-w-0">
            <p className="truncate font-medium hover:text-primary">{d.name}</p>
            <p className="text-xs text-muted-foreground">{d.doctorNo} · {d.specialization || 'General'}</p>
          </div>
        </button>
      ),
    },
    { key: 'dept', header: 'Department', cell: (d) => <span className="text-sm">{d.department?.name || '—'}</span>, hideOnMobile: true },
    {
      key: 'contact', header: 'Contact', cell: (d) => (
        <div className="text-sm">
          <p>{d.phone || '—'}</p>
          <p className="truncate text-xs text-muted-foreground">{d.email || '—'}</p>
        </div>
      ), hideOnMobile: true,
    },
    { key: 'fee', header: 'Fee', cell: (d) => <span className="text-sm font-medium">{fmtCurrency(d.consultationFee)}</span>, hideOnMobile: true },
    { key: 'exp', header: 'Experience', cell: (d) => <span className="text-sm text-muted-foreground">{d.experienceYears ? `${d.experienceYears} yrs` : '—'}</span>, hideOnMobile: true },
    { key: 'status', header: 'Status', cell: (d) => <StatusBadge status={d.status} /> },
    {
      key: 'actions', header: '', className: 'text-right', cell: (d) => (
        <div className="flex justify-end gap-1">
          <Button variant="ghost" size="icon" className="size-8" onClick={(e) => { e.stopPropagation(); openEdit(d) }}><Pencil className="size-4" /></Button>
          <Button variant="ghost" size="icon" className="size-8 text-rose-600 hover:text-rose-700" onClick={(e) => { e.stopPropagation(); setDeleteId(d.id) }}><Trash2 className="size-4" /></Button>
        </div>
      ),
    },
  ]

  return (
    <div className="space-y-5">
      <PageHeader
        title="Doctors"
        description={`${doctors.length} doctor${doctors.length !== 1 ? 's' : ''} on staff`}
        breadcrumb={[{ label: 'Home' }, { label: 'Doctors' }]}
        actions={<Button onClick={openCreate}><Plus className="mr-1.5 size-4" /> Add Doctor</Button>}
      />

      <DataTable
        columns={columns}
        rows={doctors}
        loading={isLoading}
        rowKey={(d) => d.id}
        searchPlaceholder="Search by name, ID, phone, specialization…"
        emptyTitle="No doctors found"
        emptyDescription="Add your first doctor to get started."
        onRowClick={(d) => selectDoctor(d.id)}
        filters={
          <>
            <Select value={filters.status || 'all'} onValueChange={(v) => setFilters((f) => ({ ...f, status: v === 'all' ? '' : v }))}>
              <SelectTrigger className="h-9 w-[130px]"><SelectValue placeholder="Status" /></SelectTrigger>
              <SelectContent><SelectItem value="all">All Status</SelectItem>{['Active', 'On Leave', 'Inactive'].map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
            </Select>
            <Select value={filters.departmentId || 'all'} onValueChange={(v) => setFilters((f) => ({ ...f, departmentId: v === 'all' ? '' : v }))}>
              <SelectTrigger className="h-9 w-[160px]"><SelectValue placeholder="Department" /></SelectTrigger>
              <SelectContent><SelectItem value="all">All Depts</SelectItem>{departments.map((d) => <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>)}</SelectContent>
            </Select>
          </>
        }
      />

      {/* Add/Edit Dialog */}
      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit Doctor' : 'Add New Doctor'}</DialogTitle>
            <DialogDescription>{editing ? 'Update doctor information below.' : 'Fill in the details to register a new doctor.'}</DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-2 sm:grid-cols-2">
            <Field label="Full Name *" value={form.name} onChange={(v) => setForm((f) => ({ ...f, name: v }))} placeholder="Dr. John Smith" />
            <Field label="Specialization" value={form.specialization} onChange={(v) => setForm((f) => ({ ...f, specialization: v }))} placeholder="Cardiology" />
            <div className="space-y-1.5">
              <Label>Department</Label>
              <Select value={form.departmentId || 'none'} onValueChange={(v) => setForm((f) => ({ ...f, departmentId: v === 'none' ? '' : v }))}>
                <SelectTrigger><SelectValue placeholder="Select department" /></SelectTrigger>
                <SelectContent><SelectItem value="none">— None —</SelectItem>{departments.map((d) => <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <Field label="Qualification" value={form.qualification} onChange={(v) => setForm((f) => ({ ...f, qualification: v }))} placeholder="MBBS, FCPS" />
            <Field label="Experience (years)" value={form.experienceYears} onChange={(v) => setForm((f) => ({ ...f, experienceYears: v }))} placeholder="5" type="number" />
            <Field label="Consultation Fee" value={form.consultationFee} onChange={(v) => setForm((f) => ({ ...f, consultationFee: v }))} placeholder="1500" type="number" />
            <Field label="Phone" value={form.phone} onChange={(v) => setForm((f) => ({ ...f, phone: v }))} placeholder="+92 3xx xxxxxxx" />
            <Field label="Email" value={form.email} onChange={(v) => setForm((f) => ({ ...f, email: v }))} placeholder="doctor@email.com" />
            <Field label="Available Days" value={form.availableDays} onChange={(v) => setForm((f) => ({ ...f, availableDays: v }))} placeholder="Mon, Wed, Fri" />
            <Field label="Available Time" value={form.availableTime} onChange={(v) => setForm((f) => ({ ...f, availableTime: v }))} placeholder="09:00 - 14:00" />
            <SelectField label="Status" value={form.status} onChange={(v) => setForm((f) => ({ ...f, status: v }))} options={['Active', 'On Leave', 'Inactive']} />
            <div className="space-y-1.5 sm:col-span-2">
              <Label>Address</Label>
              <Textarea rows={2} value={form.address} onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))} />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label>Profile Color</Label>
              <div className="flex flex-wrap gap-2">
                {PROFILE_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setForm((f) => ({ ...f, profileColor: c }))}
                    className={`size-8 rounded-full ring-2 ring-offset-2 ring-offset-background transition-transform hover:scale-110 ${form.profileColor === c ? 'ring-foreground' : 'ring-transparent'}`}
                    style={{ backgroundColor: c }}
                    aria-label={`Select color ${c}`}
                  />
                ))}
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setFormOpen(false)}>Cancel</Button>
            <Button onClick={submit} disabled={createMut.isPending || updateMut.isPending}>{editing ? 'Save Changes' : 'Add Doctor'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!deleteId}
        onOpenChange={(v) => !v && setDeleteId(null)}
        title="Delete Doctor"
        description="This will permanently remove the doctor record. Cannot be undone if the doctor has appointments or admissions."
        confirmLabel="Delete"
        onConfirm={() => { if (deleteId) deleteMut.mutate(deleteId) }}
      />
    </div>
  )
}

type DoctorDetail = Doctor & {
  appointments: {
    id: string; appointmentNo: string; date: string; time: string; status: string; reason: string
    patient: { id: string; patientNo: string; fullName: string; phone: string }
  }[]
  invoices: {
    id: string; invoiceNo: string; date: string; paidAmount: number; paymentStatus: string
    items: { quantity: number; unitPrice: number }[]
    discount: number
  }[]
}

function DoctorDetail({ id, onBack }: { id: string; onBack: () => void }) {
  const { data: d, isLoading } = useQuery({
    queryKey: ['doctor', id],
    queryFn: () => apiFetch<DoctorDetail>(`/api/doctors/${id}`),
  })

  if (isLoading || !d) {
    return (
      <div className="space-y-4">
        <Button variant="ghost" size="sm" onClick={onBack}><ArrowLeft className="mr-1.5 size-4" /> Back to Doctors</Button>
        <div className="h-32 animate-pulse rounded-lg bg-muted" />
      </div>
    )
  }

  const totalBilled = d.invoices.reduce((sum, inv) => {
    const subtotal = inv.items.reduce((s, it) => s + it.quantity * it.unitPrice, 0)
    return sum + Math.max(0, subtotal - inv.discount)
  }, 0)
  const totalCollected = d.invoices.reduce((s, i) => s + (i.paidAmount || 0), 0)

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <Button variant="ghost" size="sm" onClick={onBack}><ArrowLeft className="mr-1.5 size-4" /> Back to Doctors</Button>
        <Button variant="outline" size="sm" onClick={() => window.print()} className="no-print"><Printer className="mr-1.5 size-4" /> Print Profile</Button>
      </div>

      {/* Header */}
      <SectionCard>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
          <ColorAvatar name={d.name} color={d.profileColor} size="lg" />
          <div className="flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-xl font-bold">{d.name}</h2>
              <StatusBadge status={d.status} />
            </div>
            <p className="text-sm text-muted-foreground">{d.doctorNo} · {d.specialization || 'General Physician'} · {d.department?.name || 'No department'}</p>
            <div className="mt-2 flex flex-wrap gap-4 text-sm text-muted-foreground">
              <span className="flex items-center gap-1.5"><Phone className="size-3.5" /> {d.phone || '—'}</span>
              <span className="flex items-center gap-1.5"><Mail className="size-3.5" /> {d.email || '—'}</span>
              <span className="flex items-center gap-1.5"><MapPin className="size-3.5" /> {d.address || '—'}</span>
            </div>
          </div>
        </div>
      </SectionCard>

      <Tabs defaultValue="profile">
        <TabsList className="grid w-full grid-cols-3 sm:w-auto sm:grid-cols-3">
          <TabsTrigger value="profile">Profile</TabsTrigger>
          <TabsTrigger value="appointments">Appointments</TabsTrigger>
          <TabsTrigger value="earnings">Earnings</TabsTrigger>
        </TabsList>

        <TabsContent value="profile" className="mt-4">
          <SectionCard title="Doctor Information">
            <dl className="grid gap-x-6 gap-y-1 sm:grid-cols-2 lg:grid-cols-3">
              <InfoRow label="Doctor ID" value={d.doctorNo} />
              <InfoRow label="Full Name" value={d.name} />
              <InfoRow label="Specialization" value={d.specialization} />
              <InfoRow label="Department" value={d.department?.name} />
              <InfoRow label="Qualification" value={d.qualification} />
              <InfoRow label="Experience" value={d.experienceYears ? `${d.experienceYears} years` : '—'} />
              <InfoRow label="Consultation Fee" value={fmtCurrency(d.consultationFee)} />
              <InfoRow label="Available Days" value={d.availableDays} />
              <InfoRow label="Available Time" value={d.availableTime} />
              <InfoRow label="Phone" value={d.phone} />
              <InfoRow label="Email" value={d.email} />
              <InfoRow label="Address" value={d.address} />
              <InfoRow label="Total Appointments" value={d._count?.appointments ?? d.appointments.length} />
              <InfoRow label="Joined On" value={fmtDate(d.createdAt)} />
              <InfoRow label="Status" value={<StatusBadge status={d.status} />} />
            </dl>
          </SectionCard>
        </TabsContent>

        <TabsContent value="appointments" className="mt-4">
          <SectionCard title="Appointments" description={`${d.appointments.length} total`}>
            {d.appointments.length === 0 ? (
              <EmptyState icon={CalendarClock} title="No appointments yet" description="Appointments booked with this doctor will appear here." />
            ) : (
              <div className="space-y-2">
                {d.appointments.map((a) => (
                  <div key={a.id} className="flex flex-col gap-2 rounded-lg border p-3 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <p className="text-sm font-medium">{a.appointmentNo} · {a.patient.fullName}</p>
                      <p className="text-xs text-muted-foreground">{fmtDate(a.date)} {a.time} · {a.patient.phone || '—'}</p>
                      {a.reason && <p className="mt-0.5 text-xs text-muted-foreground">Reason: {a.reason}</p>}
                    </div>
                    <StatusBadge status={a.status} />
                  </div>
                ))}
              </div>
            )}
          </SectionCard>
        </TabsContent>

        <TabsContent value="earnings" className="mt-4">
          <div className="grid gap-4 sm:grid-cols-3">
            <SectionCard title="Total Billed">
              <p className="text-2xl font-bold tabular-nums">{fmtCurrency(totalBilled)}</p>
              <p className="mt-1 text-xs text-muted-foreground">Across {d.invoices.length} invoice{d.invoices.length !== 1 ? 's' : ''}</p>
            </SectionCard>
            <SectionCard title="Collected">
              <p className="text-2xl font-bold text-emerald-600 tabular-nums dark:text-emerald-400">{fmtCurrency(totalCollected)}</p>
              <p className="mt-1 text-xs text-muted-foreground">Total payments received</p>
            </SectionCard>
            <SectionCard title="Outstanding">
              <p className="text-2xl font-bold text-amber-600 tabular-nums dark:text-amber-400">{fmtCurrency(Math.max(0, totalBilled - totalCollected))}</p>
              <p className="mt-1 text-xs text-muted-foreground">Pending balance</p>
            </SectionCard>
          </div>

          <SectionCard title="Invoice History" className="mt-4">
            {d.invoices.length === 0 ? (
              <EmptyState icon={Receipt} title="No invoices yet" description="Invoices associated with this doctor will appear here." />
            ) : (
              <div className="space-y-2">
                {d.invoices.map((inv) => {
                  const subtotal = inv.items.reduce((s, it) => s + it.quantity * it.unitPrice, 0)
                  const total = Math.max(0, subtotal - inv.discount)
                  return (
                    <div key={inv.id} className="flex items-center justify-between rounded-lg border p-3">
                      <div>
                        <p className="text-sm font-medium">{inv.invoiceNo}</p>
                        <p className="text-xs text-muted-foreground">{fmtDate(inv.date)}</p>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="text-sm font-semibold">{fmtCurrency(total)}</span>
                        <StatusBadge status={inv.paymentStatus} />
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </SectionCard>
        </TabsContent>
      </Tabs>
    </div>
  )
}

function Field({ label, value, onChange, placeholder, type = 'text' }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string; type?: string }) {
  return (
    <div className="space-y-1.5">
      <Label>{label}</Label>
      <Input type={type} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} />
    </div>
  )
}
function SelectField({ label, value, onChange, options }: { label: string; value: string; onChange: (v: string) => void; options: string[] }) {
  return (
    <div className="space-y-1.5">
      <Label>{label}</Label>
      <Select value={value} onValueChange={onChange}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{options.map((o) => <SelectItem key={o} value={o}>{o}</SelectItem>)}</SelectContent></Select>
    </div>
  )
}
