'use client'

import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { apiFetch } from '@/lib/api'
import type { Department, Doctor } from '@/lib/types'
import { fmtDate } from '@/lib/format'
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
import { Card } from '@/components/ui/card'
import { Plus, Pencil, Trash2, ArrowLeft, Printer, Building2, Stethoscope, Users, UserCog, Search } from 'lucide-react'
import { toast } from 'sonner'

const EMPTY: Record<string, string> = { name: '', description: '', headDoctorId: '' }

export function DepartmentsView() {
  const qc = useQueryClient()
  const [selectedDepartmentId, setSelectedDepartmentId] = useState<string | null>(null)
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Department | null>(null)
  const [form, setForm] = useState<Record<string, string>>(EMPTY)
  const [deleteId, setDeleteId] = useState<string | null>(null)
  const [search, setSearch] = useState('')

  const { data: departments = [], isLoading } = useQuery({
    queryKey: ['departments-list'],
    queryFn: () => apiFetch<Department[]>('/api/departments'),
  })
  const { data: doctors = [] } = useQuery({
    queryKey: ['doctors-list'],
    queryFn: () => apiFetch<Doctor[]>('/api/doctors'),
  })

  const createMut = useMutation({
    mutationFn: (data: Record<string, string>) => apiFetch('/api/departments', { method: 'POST', json: data }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['departments-list'] })
      qc.invalidateQueries({ queryKey: ['dashboard'] })
      toast.success('Department added successfully.')
      setFormOpen(false)
    },
    onError: (e: Error) => toast.error(e.message),
  })
  const updateMut = useMutation({
    mutationFn: (data: Record<string, string>) => apiFetch(`/api/departments/${editing?.id}`, { method: 'PUT', json: data }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['departments-list'] })
      qc.invalidateQueries({ queryKey: ['dashboard'] })
      toast.success('Department updated successfully.')
      setFormOpen(false)
    },
    onError: (e: Error) => toast.error(e.message),
  })
  const deleteMut = useMutation({
    mutationFn: (id: string) => apiFetch(`/api/departments/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['departments-list'] })
      qc.invalidateQueries({ queryKey: ['dashboard'] })
      toast.success('Department deleted.')
      setDeleteId(null)
    },
    onError: (e: Error) => toast.error(e.message),
  })

  const openCreate = () => { setEditing(null); setForm(EMPTY); setFormOpen(true) }
  const openEdit = (d: Department) => {
    setEditing(d)
    setForm({ name: d.name, description: d.description || '', headDoctorId: d.headDoctorId || '' })
    setFormOpen(true)
  }
  const submit = () => {
    if (form.name.trim().length < 2) { toast.error('Department name must be at least 2 characters.'); return }
    if (editing) updateMut.mutate(form)
    else createMut.mutate(form)
  }

  if (selectedDepartmentId) {
    return <DepartmentDetail id={selectedDepartmentId} onBack={() => setSelectedDepartmentId(null)} />
  }

  const filtered = departments.filter((d) => {
    if (!search) return true
    const q = search.toLowerCase()
    return (
      d.name.toLowerCase().includes(q) ||
      (d.description || '').toLowerCase().includes(q) ||
      (d.headDoctor?.name || '').toLowerCase().includes(q)
    )
  })

  return (
    <div className="space-y-5">
      <PageHeader
        title="Departments"
        description={`${departments.length} department${departments.length !== 1 ? 's' : ''} registered`}
        breadcrumb={[{ label: 'Home' }, { label: 'Departments' }]}
        actions={<Button onClick={openCreate}><Plus className="mr-1.5 size-4" /> Add Department</Button>}
      />

      {/* Search bar */}
      <div className="relative w-full sm:max-w-sm">
        <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search departments…"
          className="pl-8"
        />
      </div>

      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => <div key={i} className="h-40 animate-pulse rounded-lg bg-muted" />)}
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={Building2}
          title={search ? 'No matching departments' : 'No departments yet'}
          description={search ? 'Try adjusting your search.' : 'Add your first department to organize hospital staff.'}
          action={!search && <Button onClick={openCreate}><Plus className="mr-1.5 size-4" /> Add Department</Button>}
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((d) => (
            <Card
              key={d.id}
              className="group relative cursor-pointer overflow-hidden p-5 transition-all hover:-translate-y-0.5 hover:shadow-md"
              onClick={() => setSelectedDepartmentId(d.id)}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-teal-500/12 text-teal-600 dark:text-teal-400">
                  <Building2 className="size-5" />
                </div>
                <div className="flex gap-1 no-print">
                  <Button variant="ghost" size="icon" className="size-8" onClick={(e) => { e.stopPropagation(); openEdit(d) }}>
                    <Pencil className="size-4" />
                  </Button>
                  <Button variant="ghost" size="icon" className="size-8 text-rose-600 hover:text-rose-700" onClick={(e) => { e.stopPropagation(); setDeleteId(d.id) }}>
                    <Trash2 className="size-4" />
                  </Button>
                </div>
              </div>
              <h3 className="mt-3 font-semibold leading-tight group-hover:text-primary">{d.name}</h3>
              <p className="mt-1 line-clamp-2 text-sm text-muted-foreground min-h-[2.5rem]">
                {d.description || 'No description provided.'}
              </p>
              <div className="mt-3 flex items-center gap-1.5 text-sm">
                <Stethoscope className="size-3.5 text-muted-foreground" />
                <span className="truncate">{d.headDoctor?.name || 'No head doctor'}</span>
              </div>
              <div className="mt-4 grid grid-cols-3 gap-2 border-t pt-3">
                <MiniStat icon={Stethoscope} label="Doctors" value={d._count?.doctors ?? 0} />
                <MiniStat icon={Users} label="Patients" value={d._count?.patients ?? 0} />
                <MiniStat icon={UserCog} label="Staff" value={d._count?.staff ?? 0} />
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Add/Edit Dialog */}
      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-h-[90vh] max-w-lg overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit Department' : 'Add New Department'}</DialogTitle>
            <DialogDescription>{editing ? 'Update department information below.' : 'Create a new hospital department.'}</DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-2">
            <div className="space-y-1.5">
              <Label>Department Name *</Label>
              <Input value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} placeholder="Cardiology" />
            </div>
            <div className="space-y-1.5">
              <Label>Description</Label>
              <Textarea rows={3} value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} placeholder="Brief description of the department…" />
            </div>
            <div className="space-y-1.5">
              <Label>Head Doctor</Label>
              <Select value={form.headDoctorId || 'none'} onValueChange={(v) => setForm((f) => ({ ...f, headDoctorId: v === 'none' ? '' : v }))}>
                <SelectTrigger><SelectValue placeholder="Select head doctor" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">— None —</SelectItem>
                  {doctors.map((doc) => <SelectItem key={doc.id} value={doc.id}>{doc.name} · {doc.specialization || 'General'}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setFormOpen(false)}>Cancel</Button>
            <Button onClick={submit} disabled={createMut.isPending || updateMut.isPending}>{editing ? 'Save Changes' : 'Add Department'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!deleteId}
        onOpenChange={(v) => !v && setDeleteId(null)}
        title="Delete Department"
        description="This will permanently remove the department. Cannot be undone if the department has doctors assigned."
        confirmLabel="Delete"
        onConfirm={() => { if (deleteId) deleteMut.mutate(deleteId) }}
      />
    </div>
  )
}

type DepartmentDetail = Department & {
  headDoctor?: { id: string; name: string; specialization: string } | null
  doctors: (Doctor & { department?: { id: string; name: string } | null })[]
  _count?: { doctors: number; patients: number; staff: number }
}

function DepartmentDetail({ id, onBack }: { id: string; onBack: () => void }) {
  const { data: d, isLoading } = useQuery({
    queryKey: ['department', id],
    queryFn: () => apiFetch<DepartmentDetail>(`/api/departments/${id}`),
  })

  if (isLoading || !d) {
    return (
      <div className="space-y-4">
        <Button variant="ghost" size="sm" onClick={onBack}><ArrowLeft className="mr-1.5 size-4" /> Back to Departments</Button>
        <div className="h-32 animate-pulse rounded-lg bg-muted" />
      </div>
    )
  }

  const columns: Column<Doctor & { department?: { id: string; name: string } | null }>[] = [
    {
      key: 'doctor', header: 'Doctor', cell: (doc) => (
        <div className="flex items-center gap-3">
          <ColorAvatar name={doc.name} color={doc.profileColor} size="sm" />
          <div className="min-w-0">
            <p className="truncate font-medium">{doc.name}</p>
            <p className="text-xs text-muted-foreground">{doc.doctorNo}</p>
          </div>
        </div>
      ),
    },
    { key: 'spec', header: 'Specialization', cell: (doc) => <span className="text-sm">{doc.specialization || '—'}</span>, hideOnMobile: true },
    { key: 'phone', header: 'Phone', cell: (doc) => <span className="text-sm">{doc.phone || '—'}</span>, hideOnMobile: true },
    { key: 'fee', header: 'Fee', cell: (doc) => <span className="text-sm font-medium">{doc.consultationFee ? doc.consultationFee.toLocaleString() : '—'}</span>, hideOnMobile: true },
    { key: 'status', header: 'Status', cell: (doc) => <StatusBadge status={doc.status} /> },
  ]

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <Button variant="ghost" size="sm" onClick={onBack}><ArrowLeft className="mr-1.5 size-4" /> Back to Departments</Button>
        <Button variant="outline" size="sm" onClick={() => window.print()} className="no-print"><Printer className="mr-1.5 size-4" /> Print</Button>
      </div>

      {/* Header */}
      <SectionCard>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
          <div className="flex size-14 shrink-0 items-center justify-center rounded-xl bg-teal-500/12 text-teal-600 dark:text-teal-400">
            <Building2 className="size-7" />
          </div>
          <div className="flex-1">
            <h2 className="text-xl font-bold">{d.name}</h2>
            <p className="text-sm text-muted-foreground">{d.description || 'No description provided.'}</p>
            <div className="mt-2 flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
              <span className="flex items-center gap-1.5">
                <Stethoscope className="size-3.5" />
                Head: {d.headDoctor?.name || 'Not assigned'}
              </span>
              <span className="flex items-center gap-1.5">
                <Plus className="size-3.5" /> Created {fmtDate(d.createdAt)}
              </span>
            </div>
          </div>
        </div>
      </SectionCard>

      {/* Stats */}
      <div className="grid gap-4 sm:grid-cols-3">
        <SectionCard>
          <div className="flex items-center gap-3">
            <div className="flex size-10 items-center justify-center rounded-lg bg-teal-500/12 text-teal-600 dark:text-teal-400">
              <Stethoscope className="size-5" />
            </div>
            <div>
              <p className="text-2xl font-bold tabular-nums">{d._count?.doctors ?? d.doctors.length}</p>
              <p className="text-xs text-muted-foreground">Doctors</p>
            </div>
          </div>
        </SectionCard>
        <SectionCard>
          <div className="flex items-center gap-3">
            <div className="flex size-10 items-center justify-center rounded-lg bg-violet-500/12 text-violet-600 dark:text-violet-400">
              <Users className="size-5" />
            </div>
            <div>
              <p className="text-2xl font-bold tabular-nums">{d._count?.patients ?? 0}</p>
              <p className="text-xs text-muted-foreground">Patients</p>
            </div>
          </div>
        </SectionCard>
        <SectionCard>
          <div className="flex items-center gap-3">
            <div className="flex size-10 items-center justify-center rounded-lg bg-amber-500/12 text-amber-600 dark:text-amber-400">
              <UserCog className="size-5" />
            </div>
            <div>
              <p className="text-2xl font-bold tabular-nums">{d._count?.staff ?? 0}</p>
              <p className="text-xs text-muted-foreground">Staff</p>
            </div>
          </div>
        </SectionCard>
      </div>

      {/* Head doctor info */}
      {d.headDoctor && (
        <SectionCard title="Head Doctor">
          <div className="flex items-center gap-3">
            <ColorAvatar name={d.headDoctor.name} size="md" />
            <div>
              <p className="font-medium">{d.headDoctor.name}</p>
              <p className="text-sm text-muted-foreground">{d.headDoctor.specialization || 'General Physician'}</p>
            </div>
          </div>
        </SectionCard>
      )}

      {/* Doctors table */}
      <SectionCard title="Doctors in Department" description={`${d.doctors.length} doctor${d.doctors.length !== 1 ? 's' : ''}`}>
        {d.doctors.length === 0 ? (
          <EmptyState icon={Stethoscope} title="No doctors assigned" description="No doctors are currently assigned to this department." />
        ) : (
          <DataTable
            columns={columns}
            rows={d.doctors}
            rowKey={(doc) => doc.id}
            searchable={false}
            pageSize={10}
          />
        )}
      </SectionCard>
    </div>
  )
}

function MiniStat({ icon: Icon, label, value }: { icon: React.ComponentType<{ className?: string }>; label: string; value: number }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-md bg-muted/40 p-2 text-center">
      <Icon className="size-3.5 text-muted-foreground" />
      <p className="mt-0.5 text-sm font-bold tabular-nums">{value}</p>
      <p className="text-[10px] uppercase tracking-wide text-muted-foreground">{label}</p>
    </div>
  )
}
