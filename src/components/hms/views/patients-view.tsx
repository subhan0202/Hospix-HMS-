'use client'

import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { apiFetch } from '@/lib/api'
import type { Patient, Department } from '@/lib/types'
import { fmtDate, fmtDateInput, calcAge } from '@/lib/format'
import { useNav } from '@/store/app-store'
import { PageHeader } from '@/components/hms/page-header'
import { DataTable, type Column } from '@/components/hms/data-table'
import { StatusBadge } from '@/components/hms/status-badge'
import { ColorAvatar, InfoRow, SectionCard } from '@/components/hms/ui-bits'
import { ConfirmDialog } from '@/components/hms/confirm-dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Plus, Pencil, Trash2, ArrowLeft, Phone, Mail, MapPin, Printer, CalendarDays, FlaskConical, Receipt, BedDouble } from 'lucide-react'
import { toast } from 'sonner'

const EMPTY = {
  fullName: '', guardianName: '', dob: '', gender: 'Male', bloodGroup: 'Unknown',
  phone: '', email: '', address: '', emergencyContact: '', medicalHistory: '',
  allergies: '', cnic: '', status: 'Active', departmentId: '',
}

export function PatientsView() {
  const qc = useQueryClient()
  const { selectedPatientId, selectPatient, setModule } = useNav()
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Patient | null>(null)
  const [form, setForm] = useState<Record<string, string>>(EMPTY)
  const [deleteId, setDeleteId] = useState<string | null>(null)
  const [filters, setFilters] = useState({ status: '', gender: '', departmentId: '' })

  const patientsQuery = (() => {
    const params = new URLSearchParams()
    if (filters.status) params.set('status', filters.status)
    if (filters.gender) params.set('gender', filters.gender)
    if (filters.departmentId) params.set('departmentId', filters.departmentId)
    const queryString = params.toString()
    return queryString ? `/api/patients?${queryString}` : '/api/patients'
  })()

  const { data: patients = [], isLoading } = useQuery({
    queryKey: ['patients', filters],
    queryFn: () => apiFetch<Patient[]>(patientsQuery),
  })
  const { data: departments = [] } = useQuery({
    queryKey: ['departments-list'],
    queryFn: () => apiFetch<Department[]>('/api/departments'),
  })

  const createMut = useMutation({
    mutationFn: (data: Record<string, string>) => apiFetch('/api/patients', { method: 'POST', json: data }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['patients'] }); qc.invalidateQueries({ queryKey: ['dashboard'] }); toast.success('Patient added successfully.'); setFormOpen(false) },
    onError: (e: Error) => toast.error(e.message),
  })
  const updateMut = useMutation({
    mutationFn: (data: Record<string, string>) => apiFetch(`/api/patients/${editing?.id}`, { method: 'PUT', json: data }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['patients'] }); qc.invalidateQueries({ queryKey: ['dashboard'] }); toast.success('Patient updated successfully.'); setFormOpen(false) },
    onError: (e: Error) => toast.error(e.message),
  })
  const deleteMut = useMutation({
    mutationFn: (id: string) => apiFetch(`/api/patients/${id}`, { method: 'DELETE' }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['patients'] }); qc.invalidateQueries({ queryKey: ['dashboard'] }); toast.success('Patient deleted.'); setDeleteId(null) },
    onError: (e: Error) => toast.error(e.message),
  })

  const openCreate = () => { setEditing(null); setForm(EMPTY); setFormOpen(true) }
  const openEdit = (p: Patient) => {
    setEditing(p)
    setForm({
      fullName: p.fullName, guardianName: p.guardianName, dob: fmtDateInput(p.dob),
      gender: p.gender, bloodGroup: p.bloodGroup, phone: p.phone, email: p.email,
      address: p.address, emergencyContact: p.emergencyContact, medicalHistory: p.medicalHistory,
      allergies: p.allergies, cnic: p.cnic, status: p.status, departmentId: p.departmentId || '',
    })
    setFormOpen(true)
  }
  const submit = () => {
    if (!form.fullName.trim()) { toast.error('Full name is required.'); return }
    if (editing) updateMut.mutate(form)
    else createMut.mutate(form)
  }

  // Detail view
  if (selectedPatientId) {
    return <PatientDetail id={selectedPatientId} onBack={() => selectPatient(null)} />
  }

  const columns: Column<Patient>[] = [
    {
      key: 'patient', header: 'Patient', cell: (p) => (
        <button onClick={() => selectPatient(p.id)} className="flex items-center gap-3 text-left">
          <ColorAvatar name={p.fullName} color="#0ea5a4" size="sm" />
          <div className="min-w-0">
            <p className="truncate font-medium hover:text-primary">{p.fullName}</p>
            <p className="text-xs text-muted-foreground">{p.patientNo} · {p.gender}, {p.age ?? '—'} yrs</p>
          </div>
        </button>
      ),
    },
    { key: 'phone', header: 'Contact', cell: (p) => <div className="text-sm"><p>{p.phone || '—'}</p><p className="text-xs text-muted-foreground">{p.bloodGroup}</p></div>, hideOnMobile: true },
    { key: 'dept', header: 'Department', cell: (p) => <span className="text-sm">{p.department?.name || '—'}</span>, hideOnMobile: true },
    { key: 'cnic', header: 'CNIC', cell: (p) => <span className="text-sm font-mono">{p.cnic || '—'}</span>, hideOnMobile: true },
    { key: 'registered', header: 'Registered', cell: (p) => <span className="text-sm text-muted-foreground">{fmtDate(p.createdAt)}</span>, hideOnMobile: true },
    { key: 'status', header: 'Status', cell: (p) => <StatusBadge status={p.status} /> },
    {
      key: 'actions', header: '', className: 'text-right', cell: (p) => (
        <div className="flex justify-end gap-1">
          <Button variant="ghost" size="icon" className="size-8" onClick={(e) => { e.stopPropagation(); openEdit(p) }}><Pencil className="size-4" /></Button>
          <Button variant="ghost" size="icon" className="size-8 text-rose-600 hover:text-rose-700" onClick={(e) => { e.stopPropagation(); setDeleteId(p.id) }}><Trash2 className="size-4" /></Button>
        </div>
      ),
    },
  ]

  return (
    <div className="space-y-5">
      <PageHeader
        title="Patients"
        description={`${patients.length} patient${patients.length !== 1 ? 's' : ''} registered`}
        breadcrumb={[{ label: 'Home' }, { label: 'Patients' }]}
        actions={<Button onClick={openCreate}><Plus className="mr-1.5 size-4" /> Add Patient</Button>}
      />

      <DataTable
        columns={columns}
        rows={patients}
        loading={isLoading}
        rowKey={(p) => p.id}
        searchPlaceholder="Search by name, ID, phone, CNIC…"
        emptyTitle="No patients found"
        emptyDescription="Add your first patient to get started."
        onRowClick={(p) => selectPatient(p.id)}
        filters={
          <>
            <Select value={filters.status || 'all'} onValueChange={(v) => setFilters((f) => ({ ...f, status: v === 'all' ? '' : v }))}>
              <SelectTrigger className="h-9 w-[130px]"><SelectValue placeholder="Status" /></SelectTrigger>
              <SelectContent><SelectItem value="all">All Status</SelectItem>{['Active', 'Admitted', 'Discharged', 'Inactive'].map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
            </Select>
            <Select value={filters.gender || 'all'} onValueChange={(v) => setFilters((f) => ({ ...f, gender: v === 'all' ? '' : v }))}>
              <SelectTrigger className="h-9 w-[120px]"><SelectValue placeholder="Gender" /></SelectTrigger>
              <SelectContent><SelectItem value="all">All Genders</SelectItem>{['Male', 'Female', 'Other'].map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
            </Select>
            <Select value={filters.departmentId || 'all'} onValueChange={(v) => setFilters((f) => ({ ...f, departmentId: v === 'all' ? '' : v }))}>
              <SelectTrigger className="h-9 w-[150px]"><SelectValue placeholder="Department" /></SelectTrigger>
              <SelectContent><SelectItem value="all">All Depts</SelectItem>{departments.map((d) => <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>)}</SelectContent>
            </Select>
          </>
        }
      />

      {/* Add/Edit Dialog */}
      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit Patient' : 'Add New Patient'}</DialogTitle>
            <DialogDescription>{editing ? 'Update patient information below.' : 'Fill in the patient details to register a new patient.'}</DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-2 sm:grid-cols-2">
            <Field label="Full Name *" value={form.fullName} onChange={(v) => setForm((f) => ({ ...f, fullName: v }))} />
            <Field label="Guardian Name" value={form.guardianName} onChange={(v) => setForm((f) => ({ ...f, guardianName: v }))} />
            <div className="space-y-1.5">
              <Label>Date of Birth</Label>
              <Input type="date" value={form.dob} onChange={(e) => setForm((f) => ({ ...f, dob: e.target.value }))} />
            </div>
            <SelectField label="Gender" value={form.gender} onChange={(v) => setForm((f) => ({ ...f, gender: v }))} options={['Male', 'Female', 'Other']} />
            <SelectField label="Blood Group" value={form.bloodGroup} onChange={(v) => setForm((f) => ({ ...f, bloodGroup: v }))} options={['Unknown', 'A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-']} />
            <Field label="CNIC / National ID" value={form.cnic} onChange={(v) => setForm((f) => ({ ...f, cnic: v }))} placeholder="35202-1234567-8" />
            <Field label="Phone" value={form.phone} onChange={(v) => setForm((f) => ({ ...f, phone: v }))} placeholder="+92 3xx xxxxxxx" />
            <Field label="Email" value={form.email} onChange={(v) => setForm((f) => ({ ...f, email: v }))} placeholder="patient@email.com" />
            <Field label="Emergency Contact" value={form.emergencyContact} onChange={(v) => setForm((f) => ({ ...f, emergencyContact: v }))} />
            <SelectField label="Status" value={form.status} onChange={(v) => setForm((f) => ({ ...f, status: v }))} options={['Active', 'Admitted', 'Discharged', 'Inactive']} />
            <div className="space-y-1.5">
              <Label>Department</Label>
              <Select value={form.departmentId || 'none'} onValueChange={(v) => setForm((f) => ({ ...f, departmentId: v === 'none' ? '' : v }))}>
                <SelectTrigger><SelectValue placeholder="Select department" /></SelectTrigger>
                <SelectContent><SelectItem value="none">— None —</SelectItem>{departments.map((d) => <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label>Address</Label>
              <Textarea rows={2} value={form.address} onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))} />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label>Medical History</Label>
              <Textarea rows={2} value={form.medicalHistory} onChange={(e) => setForm((f) => ({ ...f, medicalHistory: e.target.value }))} placeholder="Hypertension, Diabetes, etc." />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label>Allergies</Label>
              <Input value={form.allergies} onChange={(e) => setForm((f) => ({ ...f, allergies: e.target.value }))} placeholder="Penicillin, Pollen, etc." />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setFormOpen(false)}>Cancel</Button>
            <Button onClick={submit} disabled={createMut.isPending || updateMut.isPending}>{editing ? 'Save Changes' : 'Add Patient'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!deleteId}
        onOpenChange={(v) => !v && setDeleteId(null)}
        title="Delete Patient"
        description="This will permanently remove the patient record. This action cannot be undone."
        confirmLabel="Delete"
        onConfirm={() => deleteId && deleteMut.mutate(deleteId)}
      />
    </div>
  )
}

function PatientDetail({ id, onBack }: { id: string; onBack: () => void }) {
  const { data: p, isLoading } = useQuery({
    queryKey: ['patient', id],
    queryFn: () => apiFetch<Patient & { appointments: unknown[]; admissions: unknown[]; labTests: unknown[]; invoices: unknown[] }>(`/api/patients/${id}`),
  })
  const setModule = useNav((s) => s.setModule)

  if (isLoading || !p) {
    return <div className="space-y-4"><div className="h-32 animate-pulse rounded-lg bg-muted" /></div>
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <Button variant="ghost" size="sm" onClick={onBack}><ArrowLeft className="mr-1.5 size-4" /> Back to Patients</Button>
        <Button variant="outline" size="sm" onClick={() => window.print()} className="no-print"><Printer className="mr-1.5 size-4" /> Print Profile</Button>
      </div>

      {/* Profile header */}
      <SectionCard>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
          <ColorAvatar name={p.fullName} color="#0ea5a4" size="lg" />
          <div className="flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-xl font-bold">{p.fullName}</h2>
              <StatusBadge status={p.status} />
            </div>
            <p className="text-sm text-muted-foreground">{p.patientNo} · {p.gender}, {calcAge(p.dob)} yrs · {p.bloodGroup}</p>
            <div className="mt-2 flex flex-wrap gap-4 text-sm text-muted-foreground">
              <span className="flex items-center gap-1.5"><Phone className="size-3.5" /> {p.phone || '—'}</span>
              <span className="flex items-center gap-1.5"><Mail className="size-3.5" /> {p.email || '—'}</span>
              <span className="flex items-center gap-1.5"><MapPin className="size-3.5" /> {p.address || '—'}</span>
            </div>
          </div>
        </div>
      </SectionCard>

      <Tabs defaultValue="personal">
        <TabsList className="grid w-full grid-cols-3 sm:w-auto sm:grid-cols-6">
          <TabsTrigger value="personal">Personal</TabsTrigger>
          <TabsTrigger value="medical">Medical</TabsTrigger>
          <TabsTrigger value="appointments">Visits</TabsTrigger>
          <TabsTrigger value="labs">Labs</TabsTrigger>
          <TabsTrigger value="billing">Billing</TabsTrigger>
          <TabsTrigger value="admissions">Admissions</TabsTrigger>
        </TabsList>

        <TabsContent value="personal" className="mt-4">
          <SectionCard title="Personal Information">
            <dl className="grid gap-x-6 gap-y-1 sm:grid-cols-2 lg:grid-cols-3">
              <InfoRow label="Patient ID" value={p.patientNo} />
              <InfoRow label="Full Name" value={p.fullName} />
              <InfoRow label="Guardian Name" value={p.guardianName} />
              <InfoRow label="Date of Birth" value={fmtDate(p.dob)} />
              <InfoRow label="Age" value={`${calcAge(p.dob) ?? '—'} years`} />
              <InfoRow label="Gender" value={p.gender} />
              <InfoRow label="Blood Group" value={p.bloodGroup} />
              <InfoRow label="CNIC" value={p.cnic} />
              <InfoRow label="Phone" value={p.phone} />
              <InfoRow label="Email" value={p.email} />
              <InfoRow label="Emergency Contact" value={p.emergencyContact} />
              <InfoRow label="Address" value={p.address} />
              <InfoRow label="Department" value={p.department?.name} />
              <InfoRow label="Registered On" value={fmtDate(p.createdAt)} />
              <InfoRow label="Status" value={<StatusBadge status={p.status} />} />
            </dl>
          </SectionCard>
        </TabsContent>

        <TabsContent value="medical" className="mt-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <SectionCard title="Medical History"><p className="text-sm whitespace-pre-wrap">{p.medicalHistory || 'No medical history recorded.'}</p></SectionCard>
            <SectionCard title="Allergies"><p className="text-sm whitespace-pre-wrap">{p.allergies || 'No known allergies.'}</p></SectionCard>
          </div>
        </TabsContent>

        <TabsContent value="appointments" className="mt-4">
          <SectionCard title="Appointments & Visits" description={`${p.appointments.length} total`}>
            {p.appointments.length === 0 ? <EmptyMini text="No appointments yet" /> : (
              <div className="space-y-2">
                {p.appointments.map((a: never) => {
                  const ap = a as { id: string; appointmentNo: string; date: string; time: string; status: string; reason: string; doctor: { name: string } }
                  return (
                    <div key={ap.id} className="flex items-center justify-between rounded-lg border p-3">
                      <div>
                        <p className="text-sm font-medium">{ap.appointmentNo} · {ap.doctor.name}</p>
                        <p className="text-xs text-muted-foreground">{fmtDate(ap.date)} {ap.time} · {ap.reason}</p>
                      </div>
                      <StatusBadge status={ap.status} />
                    </div>
                  )
                })}
              </div>
            )}
          </SectionCard>
        </TabsContent>

        <TabsContent value="labs" className="mt-4">
          <SectionCard title="Lab Reports" description={`${p.labTests.length} total`}>
            {p.labTests.length === 0 ? <EmptyMini text="No lab tests yet" /> : (
              <div className="space-y-2">
                {p.labTests.map((t: never) => {
                  const lt = t as { id: string; testNo: string; testName: string; date: string; status: string; result: string }
                  return (
                    <div key={lt.id} className="flex items-center justify-between rounded-lg border p-3">
                      <div><p className="text-sm font-medium">{lt.testName}</p><p className="text-xs text-muted-foreground">{lt.testNo} · {fmtDate(lt.date)}</p></div>
                      <StatusBadge status={lt.status} />
                    </div>
                  )
                })}
              </div>
            )}
          </SectionCard>
        </TabsContent>

        <TabsContent value="billing" className="mt-4">
          <SectionCard title="Billing History" description={`${p.invoices.length} invoices`}>
            {p.invoices.length === 0 ? <EmptyMini text="No invoices yet" /> : (
              <div className="space-y-2">
                {p.invoices.map((i: never) => {
                  const inv = i as { id: string; invoiceNo: string; date: string; paymentStatus: string; items: { quantity: number; unitPrice: number }[]; discount?: number | null; tax?: number | null; paidAmount: number }
                  const subtotal = inv.items.reduce((s, it) => s + it.quantity * it.unitPrice, 0)
                  const discount = Math.max(0, Number(inv.discount) || 0)
                  const tax = Math.max(0, Number(inv.tax ?? 0) || 0)
                  const total = Math.max(0, subtotal - discount + tax)
                  return (
                    <div key={inv.id} className="flex items-center justify-between rounded-lg border p-3">
                      <div><p className="text-sm font-medium">{inv.invoiceNo}</p><p className="text-xs text-muted-foreground">{fmtDate(inv.date)}</p></div>
                      <div className="flex items-center gap-3"><span className="text-sm font-semibold">PKR {total.toLocaleString()}</span><StatusBadge status={inv.paymentStatus} /></div>
                    </div>
                  )
                })}
              </div>
            )}
          </SectionCard>
        </TabsContent>

        <TabsContent value="admissions" className="mt-4">
          <SectionCard title="Admission History" description={`${p.admissions.length} admissions`}>
            {p.admissions.length === 0 ? <EmptyMini text="No admissions yet" /> : (
              <div className="space-y-2">
                {p.admissions.map((a: never) => {
                  const adm = a as { id: string; admissionNo: string; admissionDate: string; status: string; diagnosis: string; bed: { bedNo: string; room: { roomNo: string } } }
                  return (
                    <div key={adm.id} className="flex items-center justify-between rounded-lg border p-3">
                      <div><p className="text-sm font-medium">{adm.admissionNo} · Bed {adm.bed.bedNo} (Room {adm.bed.room.roomNo})</p><p className="text-xs text-muted-foreground">{fmtDate(adm.admissionDate)} · {adm.diagnosis}</p></div>
                      <StatusBadge status={adm.status} />
                    </div>
                  )
                })}
              </div>
            )}
          </SectionCard>
        </TabsContent>
      </Tabs>

      <div className="flex flex-wrap gap-2 no-print">
        <Button variant="outline" size="sm" onClick={() => setModule('appointments')}><CalendarDays className="mr-1.5 size-4" /> Book Appointment</Button>
        <Button variant="outline" size="sm" onClick={() => setModule('laboratory')}><FlaskConical className="mr-1.5 size-4" /> Request Lab Test</Button>
        <Button variant="outline" size="sm" onClick={() => setModule('billing')}><Receipt className="mr-1.5 size-4" /> Create Invoice</Button>
        <Button variant="outline" size="sm" onClick={() => setModule('admissions')}><BedDouble className="mr-1.5 size-4" /> Admit Patient</Button>
      </div>
    </div>
  )
}

function Field({ label, value, onChange, placeholder }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string }) {
  return (
    <div className="space-y-1.5">
      <Label>{label}</Label>
      <Input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} />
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
function EmptyMini({ text }: { text: string }) {
  return <div className="py-8 text-center text-sm text-muted-foreground">{text}</div>
}

