'use client'

import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { apiFetch } from '@/lib/api'
import type { Admission, Bed, Patient, Doctor, Department } from '@/lib/types'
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
  DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Plus, Pencil, Trash2, MoreVertical, LogOut, ArrowRightLeft, BedDouble,
  Activity, ClipboardCheck, FileText, Printer,
} from 'lucide-react'
import { toast } from 'sonner'

const todayStr = () => fmtDateInput(new Date())

const EMPTY_FORM = {
  patientId: '', doctorId: '', departmentId: '', bedId: '',
  admissionDate: todayStr(), expectedDischarge: '',
  diagnosis: '', notes: '',
}

export function AdmissionsView() {
  const qc = useQueryClient()
  const [filters, setFilters] = useState({ q: '', status: '' })
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Admission | null>(null)
  const [form, setForm] = useState<Record<string, string>>(EMPTY_FORM)
  const [deleteId, setDeleteId] = useState<string | null>(null)
  const [dischargeId, setDischargeId] = useState<string | null>(null)
  const [transferAdm, setTransferAdm] = useState<Admission | null>(null)
  const [newBedId, setNewBedId] = useState('')
  const [detailId, setDetailId] = useState<string | null>(null)

  // Build query string
  const qs = `${filters.q ? `?q=${encodeURIComponent(filters.q)}` : ''}${filters.status ? `${filters.q ? '&' : '?'}status=${filters.status}` : ''}`

  const { data: admissions = [], isLoading } = useQuery({
    queryKey: ['admissions', filters],
    queryFn: () => apiFetch<Admission[]>(`/api/admissions${qs}`),
  })

  const { data: availableBeds = [] } = useQuery({
    queryKey: ['beds', 'Available'],
    queryFn: () => apiFetch<Bed[]>('/api/beds?status=Available'),
    enabled: formOpen || !!transferAdm,
  })
  const { data: patients = [] } = useQuery({
    queryKey: ['patients-list'],
    queryFn: () => apiFetch<Patient[]>('/api/patients'),
    enabled: formOpen,
  })
  const { data: doctors = [] } = useQuery({
    queryKey: ['doctors-list'],
    queryFn: () => apiFetch<Doctor[]>('/api/doctors'),
    enabled: formOpen,
  })
  const { data: departments = [] } = useQuery({
    queryKey: ['departments-list'],
    queryFn: () => apiFetch<Department[]>('/api/departments'),
    enabled: formOpen,
  })

  // Stats
  const admittedCount = admissions.filter((a) => a.status === 'Admitted').length
  const dischargedTotal = admissions.filter((a) => a.status === 'Discharged').length
  const today = new Date(); today.setHours(0, 0, 0, 0)
  const dischargedToday = admissions.filter((a) => {
    if (a.status !== 'Discharged' || !a.actualDischarge) return false
    const d = new Date(a.actualDischarge); d.setHours(0, 0, 0, 0)
    return d.getTime() === today.getTime()
  }).length

  const createMut = useMutation({
    mutationFn: (data: Record<string, string>) => apiFetch('/api/admissions', { method: 'POST', json: data }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admissions'] })
      qc.invalidateQueries({ queryKey: ['beds'] })
      qc.invalidateQueries({ queryKey: ['dashboard'] })
      toast.success('Patient admitted successfully.')
      setFormOpen(false)
    },
    onError: (e: Error) => toast.error(e.message),
  })
  const updateMut = useMutation({
    mutationFn: (data: Record<string, string>) => apiFetch(`/api/admissions/${editing?.id}`, { method: 'PATCH', json: data }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admissions'] })
      qc.invalidateQueries({ queryKey: ['dashboard'] })
      toast.success('Admission updated.')
      setFormOpen(false)
    },
    onError: (e: Error) => toast.error(e.message),
  })
  const deleteMut = useMutation({
    mutationFn: (id: string) => apiFetch(`/api/admissions/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admissions'] })
      qc.invalidateQueries({ queryKey: ['beds'] })
      qc.invalidateQueries({ queryKey: ['dashboard'] })
      toast.success('Admission record deleted.')
      setDeleteId(null)
    },
    onError: (e: Error) => toast.error(e.message),
  })
  const dischargeMut = useMutation({
    mutationFn: (id: string) => apiFetch(`/api/admissions/${id}`, { method: 'PATCH', json: { status: 'Discharged' } }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admissions'] })
      qc.invalidateQueries({ queryKey: ['beds'] })
      qc.invalidateQueries({ queryKey: ['dashboard'] })
      toast.success('Patient discharged. Bed released.')
      setDischargeId(null)
    },
    onError: (e: Error) => toast.error(e.message),
  })
  const transferMut = useMutation({
    mutationFn: (vars: { id: string; newBedId: string }) => apiFetch(`/api/admissions/${vars.id}`, { method: 'PATCH', json: { status: 'Transferred', newBedId: vars.newBedId } }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admissions'] })
      qc.invalidateQueries({ queryKey: ['beds'] })
      qc.invalidateQueries({ queryKey: ['dashboard'] })
      toast.success('Patient transferred to new bed.')
      setTransferAdm(null); setNewBedId('')
    },
    onError: (e: Error) => toast.error(e.message),
  })

  const openCreate = () => { setEditing(null); setForm(EMPTY_FORM); setFormOpen(true) }
  const openEdit = (a: Admission) => {
    setEditing(a)
    setForm({
      patientId: a.patientId, doctorId: a.doctorId, departmentId: a.departmentId || '',
      bedId: a.bedId, admissionDate: fmtDateInput(a.admissionDate), expectedDischarge: fmtDateInput(a.expectedDischarge),
      diagnosis: a.diagnosis, notes: a.notes,
    })
    setFormOpen(true)
  }
  const submit = () => {
    if (!form.patientId) { toast.error('Patient is required.'); return }
    if (!form.doctorId) { toast.error('Doctor is required.'); return }
    if (!form.bedId) { toast.error('Bed is required.'); return }
    if (editing) {
      const { bedId: _bedId, ...rest } = form
      void _bedId
      updateMut.mutate(rest)
    } else {
      createMut.mutate(form)
    }
  }

  const columns: Column<Admission>[] = [
    {
      key: 'admission', header: 'Admission', cell: (a) => (
        <div className="min-w-0">
          <p className="font-medium font-mono text-xs">{a.admissionNo}</p>
          <p className="truncate text-sm text-muted-foreground">{a.diagnosis || 'No diagnosis'}</p>
        </div>
      ),
    },
    {
      key: 'patient', header: 'Patient', cell: (a) => (
        <button onClick={(e) => { e.stopPropagation(); setDetailId(a.id) }} className="flex items-center gap-2.5 text-left">
          <ColorAvatar name={a.patient?.fullName || '?'} color="#0ea5a4" size="sm" />
          <div className="min-w-0">
            <p className="truncate text-sm font-medium hover:text-primary">{a.patient?.fullName || '—'}</p>
            <p className="text-xs text-muted-foreground">{a.patient?.patientNo || '—'}</p>
          </div>
        </button>
      ),
    },
    { key: 'doctor', header: 'Doctor', cell: (a) => <span className="text-sm">{a.doctor?.name || '—'}</span>, hideOnMobile: true },
    {
      key: 'bed', header: 'Bed / Room', cell: (a) => (
        <div className="text-sm">
          <p>{a.bed?.bedNo ? `Bed ${a.bed.bedNo}` : '—'}</p>
          <p className="text-xs text-muted-foreground">{a.bed?.room ? `${a.bed.room.roomNo} · ${a.bed.room.roomType}` : '—'}</p>
        </div>
      ), hideOnMobile: true,
    },
    { key: 'admitted', header: 'Admitted', cell: (a) => <span className="text-sm text-muted-foreground">{fmtDate(a.admissionDate)}</span>, hideOnMobile: true },
    { key: 'expected', header: 'Exp. Discharge', cell: (a) => <span className="text-sm text-muted-foreground">{fmtDate(a.expectedDischarge)}</span>, hideOnMobile: true },
    { key: 'status', header: 'Status', cell: (a) => <StatusBadge status={a.status} /> },
    {
      key: 'actions', header: '', className: 'text-right', cell: (a) => (
        <div className="flex justify-end">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="size-8" onClick={(e) => e.stopPropagation()}>
                <MoreVertical className="size-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" onClick={(e) => e.stopPropagation()}>
              <DropdownMenuItem onClick={() => setDetailId(a.id)}>View Details</DropdownMenuItem>
              {a.status === 'Admitted' && (
                <>
                  <DropdownMenuItem onClick={() => setDischargeId(a.id)}>
                    <LogOut className="mr-2 size-4" /> Discharge
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => { setTransferAdm(a); setNewBedId('') }}>
                    <ArrowRightLeft className="mr-2 size-4" /> Transfer Bed
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                </>
              )}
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

  // Detail dialog
  const detail = admissions.find((a) => a.id === detailId) || null

  return (
    <div className="space-y-5">
      <PageHeader
        title="Admissions"
        description={`${admissions.length} admission record${admissions.length !== 1 ? 's' : ''} · ${admittedCount} currently admitted`}
        breadcrumb={[{ label: 'Home' }, { label: 'Admissions' }]}
        actions={<Button onClick={openCreate}><Plus className="mr-1.5 size-4" /> Admit Patient</Button>}
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard title="Currently Admitted" value={admittedCount} icon={Activity} tone="teal" hint="Inpatient beds occupied" />
        <StatCard title="Discharged Today" value={dischargedToday} icon={ClipboardCheck} tone="emerald" hint={`${dischargedTotal} total discharges`} />
        <StatCard title="Total Admissions" value={admissions.length} icon={FileText} tone="amber" />
        <StatCard title="Available Beds" value={availableBeds.length} icon={BedDouble} tone="cyan" onClick={() => { /* navigate handled elsewhere */ }} />
      </div>

      <DataTable
        columns={columns}
        rows={admissions}
        loading={isLoading}
        rowKey={(a) => a.id}
        searchValue={filters.q}
        onSearchChange={(v) => setFilters((f) => ({ ...f, q: v }))}
        searchPlaceholder="Search by patient, admission no, diagnosis…"
        emptyTitle="No admissions found"
        emptyDescription="Admit a patient to create the first admission record."
        onRowClick={(a) => setDetailId(a.id)}
        filters={
          <Select value={filters.status || 'all'} onValueChange={(v) => setFilters((f) => ({ ...f, status: v === 'all' ? '' : v }))}>
            <SelectTrigger className="h-9 w-[150px]"><SelectValue placeholder="Status" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Status</SelectItem>
              {['Admitted', 'Discharged', 'Transferred'].map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
            </SelectContent>
          </Select>
        }
      />

      {/* Add / Edit Admission Dialog */}
      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit Admission' : 'Admit Patient'}</DialogTitle>
            <DialogDescription>{editing ? 'Update admission information below.' : 'Register a new inpatient admission. The selected bed will be marked occupied.'}</DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-2 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Patient *</Label>
              <Select value={form.patientId || 'none'} onValueChange={(v) => setForm((f) => ({ ...f, patientId: v === 'none' ? '' : v }))} disabled={!!editing}>
                <SelectTrigger><SelectValue placeholder="Select patient" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">— Select —</SelectItem>
                  {patients.map((p) => <SelectItem key={p.id} value={p.id}>{p.fullName} ({p.patientNo})</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Doctor *</Label>
              <Select value={form.doctorId || 'none'} onValueChange={(v) => setForm((f) => ({ ...f, doctorId: v === 'none' ? '' : v }))}>
                <SelectTrigger><SelectValue placeholder="Select doctor" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">— Select —</SelectItem>
                  {doctors.map((d) => <SelectItem key={d.id} value={d.id}>{d.name} · {d.specialization}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Department</Label>
              <Select value={form.departmentId || 'none'} onValueChange={(v) => setForm((f) => ({ ...f, departmentId: v === 'none' ? '' : v }))}>
                <SelectTrigger><SelectValue placeholder="Optional" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">— None —</SelectItem>
                  {departments.map((d) => <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>{editing ? 'Bed' : 'Bed *'}</Label>
              <Select value={form.bedId || 'none'} onValueChange={(v) => setForm((f) => ({ ...f, bedId: v === 'none' ? '' : v }))} disabled={!!editing}>
                <SelectTrigger><SelectValue placeholder={editing ? 'Transfer via Transfer action' : 'Select available bed'} /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">— Select —</SelectItem>
                  {availableBeds.map((b) => (
                    <SelectItem key={b.id} value={b.id}>Bed {b.bedNo} · Room {b.room?.roomNo} ({b.room?.roomType})</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {!editing && availableBeds.length === 0 && (
                <p className="text-xs text-amber-600">No beds currently available.</p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label>Admission Date</Label>
              <Input type="date" value={form.admissionDate} onChange={(e) => setForm((f) => ({ ...f, admissionDate: e.target.value }))} />
            </div>
            <div className="space-y-1.5">
              <Label>Expected Discharge</Label>
              <Input type="date" value={form.expectedDischarge} onChange={(e) => setForm((f) => ({ ...f, expectedDischarge: e.target.value }))} />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label>Diagnosis</Label>
              <Input value={form.diagnosis} onChange={(e) => setForm((f) => ({ ...f, diagnosis: e.target.value }))} placeholder="Primary diagnosis at admission" />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label>Clinical Notes</Label>
              <Textarea rows={3} value={form.notes} onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))} placeholder="Treatment plan, allergies, etc." />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setFormOpen(false)}>Cancel</Button>
            <Button onClick={submit} disabled={createMut.isPending || updateMut.isPending}>
              {editing ? 'Save Changes' : 'Admit Patient'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Transfer Dialog */}
      <Dialog open={!!transferAdm} onOpenChange={(v) => !v && setTransferAdm(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Transfer Patient to New Bed</DialogTitle>
            <DialogDescription>
              Move {transferAdm?.patient?.fullName} ({transferAdm?.admissionNo}) to a different available bed. The current bed will be released.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5 py-2">
            <Label>New Bed *</Label>
            <Select value={newBedId || 'none'} onValueChange={(v) => setNewBedId(v === 'none' ? '' : v)}>
              <SelectTrigger><SelectValue placeholder="Select available bed" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">— Select —</SelectItem>
                {availableBeds
                  .filter((b) => b.id !== transferAdm?.bedId)
                  .map((b) => (
                    <SelectItem key={b.id} value={b.id}>Bed {b.bedNo} · Room {b.room?.roomNo} ({b.room?.roomType})</SelectItem>
                  ))}
              </SelectContent>
            </Select>
            {availableBeds.filter((b) => b.id !== transferAdm?.bedId).length === 0 && (
              <p className="text-xs text-amber-600">No other beds currently available. Free up a bed first.</p>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setTransferAdm(null)}>Cancel</Button>
            <Button
              onClick={() => transferAdm && newBedId && transferMut.mutate({ id: transferAdm.id, newBedId })}
              disabled={!newBedId || transferMut.isPending}
            >
              Transfer Patient
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Discharge Confirm */}
      <ConfirmDialog
        open={!!dischargeId}
        onOpenChange={(v) => !v && setDischargeId(null)}
        title="Discharge Patient"
        description="This will mark the admission as Discharged, release the bed (set to Available), and update the patient's status. Proceed?"
        confirmLabel="Discharge"
        destructive={false}
        onConfirm={() => dischargeId && dischargeMut.mutate(dischargeId)}
      />

      {/* Delete Confirm */}
      <ConfirmDialog
        open={!!deleteId}
        onOpenChange={(v) => !v && setDeleteId(null)}
        title="Delete Admission"
        description="This will permanently remove the admission record. If currently admitted, the bed will be released. This action cannot be undone."
        confirmLabel="Delete"
        onConfirm={() => deleteId && deleteMut.mutate(deleteId)}
      />

      {/* Detail Dialog */}
      <Dialog open={!!detailId} onOpenChange={(v) => !v && setDetailId(null)}>
        <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
          {detail ? (
            <>
              <DialogHeader>
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <DialogTitle className="font-mono">{detail.admissionNo}</DialogTitle>
                    <DialogDescription>Admission record detail</DialogDescription>
                  </div>
                  <StatusBadge status={detail.status} />
                </div>
              </DialogHeader>
              <div className="space-y-4 py-2">
                <div className="flex items-center gap-3 rounded-lg border bg-muted/30 p-3">
                  <ColorAvatar name={detail.patient?.fullName || '?'} color="#0ea5a4" size="md" />
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">{detail.patient?.fullName}</p>
                    <p className="text-xs text-muted-foreground">{detail.patient?.patientNo} · {detail.patient?.phone || 'No phone'}</p>
                  </div>
                  <Button variant="outline" size="sm" onClick={() => window.print()} className="no-print">
                    <Printer className="mr-1.5 size-4" /> Print
                  </Button>
                </div>
                <SectionCard title="Admission Information">
                  <dl className="grid gap-x-6 gap-y-1 sm:grid-cols-2">
                    <InfoRow label="Doctor" value={detail.doctor?.name || '—'} />
                    <InfoRow label="Department" value={detail.department?.name || '—'} />
                    <InfoRow label="Bed" value={detail.bed?.bedNo ? `Bed ${detail.bed.bedNo}` : '—'} />
                    <InfoRow label="Room" value={detail.bed?.room ? `${detail.bed.room.roomNo} · ${detail.bed.room.roomType}` : '—'} />
                    <InfoRow label="Admission Date" value={fmtDate(detail.admissionDate)} />
                    <InfoRow label="Expected Discharge" value={fmtDate(detail.expectedDischarge)} />
                    <InfoRow label="Actual Discharge" value={fmtDate(detail.actualDischarge)} />
                    <InfoRow label="Created" value={fmtDate(detail.createdAt)} />
                  </dl>
                </SectionCard>
                <SectionCard title="Clinical Information">
                  <div className="space-y-3">
                    <div>
                      <p className="mb-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">Diagnosis</p>
                      <p className="text-sm whitespace-pre-wrap">{detail.diagnosis || 'No diagnosis recorded.'}</p>
                    </div>
                    <div>
                      <p className="mb-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">Notes</p>
                      <p className="text-sm whitespace-pre-wrap">{detail.notes || 'No notes recorded.'}</p>
                    </div>
                  </div>
                </SectionCard>
              </div>
              {detail.status === 'Admitted' && (
                <DialogFooter className="no-print">
                  <Button variant="outline" onClick={() => { setTransferAdm(detail); setDetailId(null); setNewBedId('') }}>
                    <ArrowRightLeft className="mr-1.5 size-4" /> Transfer
                  </Button>
                  <Button onClick={() => { setDischargeId(detail.id); setDetailId(null) }}>
                    <LogOut className="mr-1.5 size-4" /> Discharge
                  </Button>
                </DialogFooter>
              )}
            </>
          ) : (
            <div className="space-y-3 py-4">
              <Skeleton className="h-6 w-40" />
              <Skeleton className="h-20" />
              <Skeleton className="h-40" />
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
