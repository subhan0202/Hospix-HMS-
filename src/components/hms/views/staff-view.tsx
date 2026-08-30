'use client'

import { useMemo, useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { apiFetch } from '@/lib/api'
import type { Staff, Department } from '@/lib/types'
import { fmtCurrency, fmtDate, fmtDateInput } from '@/lib/format'
import { PageHeader } from '@/components/hms/page-header'
import { DataTable, type Column } from '@/components/hms/data-table'
import { StatusBadge } from '@/components/hms/status-badge'
import { StatCard } from '@/components/hms/stat-card'
import { ColorAvatar } from '@/components/hms/ui-bits'
import { ConfirmDialog } from '@/components/hms/confirm-dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog'
import { Badge } from '@/components/ui/badge'
import { Plus, Pencil, Trash2, Users, UserCheck, CalendarOff, Wallet, Mail, Phone } from 'lucide-react'
import { toast } from 'sonner'

const ROLES = ['Nurse', 'Receptionist', 'Pharmacist', 'Lab Technician', 'Accountant', 'Admin', 'Security', 'Other'] as const
const STATUSES = ['Active', 'On Leave', 'Inactive'] as const
const COLOR_PRESETS = ['#0ea5a4', '#6366f1', '#ec4899', '#f59e0b', '#10b981', '#8b5cf6', '#ef4444', '#14b8a6', '#f97316']

const EMPTY: Record<string, string> = {
  name: '', role: 'Nurse', departmentId: '', phone: '', email: '', address: '',
  joiningDate: fmtDateInput(new Date()), salary: '0', status: 'Active', avatarColor: COLOR_PRESETS[0],
}

function roleTone(role: string): string {
  switch (role) {
    case 'Nurse': return 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
    case 'Receptionist': return 'bg-amber-500/12 text-amber-700 dark:text-amber-300'
    case 'Pharmacist': return 'bg-violet-500/12 text-violet-700 dark:text-violet-300'
    case 'Lab Technician': return 'bg-cyan-500/12 text-cyan-700 dark:text-cyan-300'
    case 'Accountant': return 'bg-orange-500/12 text-orange-700 dark:text-orange-300'
    case 'Admin': return 'bg-rose-500/12 text-rose-700 dark:text-rose-300'
    case 'Security': return 'bg-teal-500/12 text-teal-700 dark:text-teal-300'
    default: return 'bg-secondary text-secondary-foreground'
  }
}

export function StaffView() {
  const qc = useQueryClient()
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Staff | null>(null)
  const [form, setForm] = useState<Record<string, string>>(EMPTY)
  const [deleteId, setDeleteId] = useState<string | null>(null)
  const [q, setQ] = useState('')
  const [filters, setFilters] = useState({ role: '', departmentId: '', status: '' })

  const queryParams = useMemo(() => {
    const p = new URLSearchParams()
    if (filters.role) p.set('role', filters.role)
    if (filters.departmentId) p.set('departmentId', filters.departmentId)
    if (filters.status) p.set('status', filters.status)
    return p.toString()
  }, [filters])

  const { data: staff = [], isLoading } = useQuery({
    queryKey: ['staff', queryParams],
    queryFn: () => apiFetch<Staff[]>(`/api/staff${queryParams ? `?${queryParams}` : ''}`),
  })
  const { data: departments = [] } = useQuery({
    queryKey: ['departments-list'],
    queryFn: () => apiFetch<Department[]>('/api/departments'),
  })

  const filtered = useMemo(() => {
    if (!q.trim()) return staff
    const term = q.toLowerCase()
    return staff.filter((s) =>
      s.name.toLowerCase().includes(term) ||
      s.staffNo.toLowerCase().includes(term) ||
      (s.phone || '').toLowerCase().includes(term) ||
      (s.email || '').toLowerCase().includes(term)
    )
  }, [staff, q])

  const stats = useMemo(() => {
    const total = staff.length
    const active = staff.filter((s) => s.status === 'Active').length
    const onLeave = staff.filter((s) => s.status === 'On Leave').length
    const payroll = staff.reduce((sum, s) => sum + (Number(s.salary) || 0), 0)
    return { total, active, onLeave, payroll }
  }, [staff])

  const createMut = useMutation({
    mutationFn: (data: Record<string, string>) => apiFetch('/api/staff', { method: 'POST', json: data }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['staff'] })
      qc.invalidateQueries({ queryKey: ['dashboard'] })
      toast.success('Staff member added successfully.')
      setFormOpen(false)
    },
    onError: (e: Error) => toast.error(e.message),
  })
  const updateMut = useMutation({
    mutationFn: (data: Record<string, string>) => apiFetch(`/api/staff/${editing?.id}`, { method: 'PUT', json: data }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['staff'] })
      qc.invalidateQueries({ queryKey: ['dashboard'] })
      toast.success('Staff member updated successfully.')
      setFormOpen(false)
    },
    onError: (e: Error) => toast.error(e.message),
  })
  const deleteMut = useMutation({
    mutationFn: (id: string) => apiFetch(`/api/staff/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['staff'] })
      qc.invalidateQueries({ queryKey: ['dashboard'] })
      toast.success('Staff member deleted.')
      setDeleteId(null)
    },
    onError: (e: Error) => toast.error(e.message),
  })

  const openCreate = () => { setEditing(null); setForm(EMPTY); setFormOpen(true) }
  const openEdit = (s: Staff) => {
    setEditing(s)
    setForm({
      name: s.name,
      role: s.role,
      departmentId: s.departmentId || '',
      phone: s.phone,
      email: s.email,
      address: s.address,
      joiningDate: fmtDateInput(s.joiningDate),
      salary: String(s.salary ?? 0),
      status: s.status,
      avatarColor: s.avatarColor || COLOR_PRESETS[0],
    })
    setFormOpen(true)
  }
  const submit = () => {
    if (!form.name.trim() || form.name.trim().length < 3) {
      toast.error('Staff name must be at least 3 characters.')
      return
    }
    if (form.salary !== '' && Number(form.salary) < 0) {
      toast.error('Salary cannot be negative.')
      return
    }
    if (editing) updateMut.mutate(form)
    else createMut.mutate(form)
  }

  const columns: Column<Staff>[] = [
    {
      key: 'staff',
      header: 'Staff',
      cell: (s) => (
        <div className="flex items-center gap-3">
          <ColorAvatar name={s.name} color={s.avatarColor} size="sm" />
          <div className="min-w-0">
            <p className="truncate font-medium">{s.name}</p>
            <p className="text-xs text-muted-foreground">{s.staffNo}</p>
          </div>
        </div>
      ),
    },
    { key: 'role', header: 'Role', cell: (s) => <Badge variant="outline" className={`font-medium ${roleTone(s.role)}`}>{s.role}</Badge> },
    { key: 'dept', header: 'Department', cell: (s) => <span className="text-sm">{s.department?.name || '—'}</span>, hideOnMobile: true },
    {
      key: 'contact',
      header: 'Contact',
      cell: (s) => (
        <div className="text-sm">
          <p className="flex items-center gap-1.5"><Phone className="size-3 text-muted-foreground" /> {s.phone || '—'}</p>
          <p className="flex items-center gap-1.5 text-xs text-muted-foreground"><Mail className="size-3" /> {s.email || '—'}</p>
        </div>
      ),
      hideOnMobile: true,
    },
    { key: 'joined', header: 'Joined', cell: (s) => <span className="text-sm text-muted-foreground">{fmtDate(s.joiningDate)}</span>, hideOnMobile: true },
    { key: 'salary', header: 'Salary', cell: (s) => <span className="text-sm font-medium tabular-nums">{fmtCurrency(Number(s.salary) || 0)}</span>, hideOnMobile: true },
    { key: 'status', header: 'Status', cell: (s) => <StatusBadge status={s.status} /> },
    {
      key: 'actions',
      header: '',
      className: 'text-right',
      cell: (s) => (
        <div className="flex justify-end gap-1">
          <Button variant="ghost" size="icon" className="size-8" onClick={(e) => { e.stopPropagation(); openEdit(s) }} aria-label="Edit"><Pencil className="size-4" /></Button>
          <Button variant="ghost" size="icon" className="size-8 text-rose-600 hover:text-rose-700" onClick={(e) => { e.stopPropagation(); setDeleteId(s.id) }} aria-label="Delete"><Trash2 className="size-4" /></Button>
        </div>
      ),
    },
  ]

  return (
    <div className="space-y-5">
      <PageHeader
        title="Staff"
        description={`${stats.total} staff member${stats.total !== 1 ? 's' : ''} · Payroll ${fmtCurrency(stats.payroll)}`}
        breadcrumb={[{ label: 'Home' }, { label: 'Staff' }]}
        actions={<Button onClick={openCreate}><Plus className="mr-1.5 size-4" /> Add Staff</Button>}
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard title="Total Staff" value={stats.total} icon={Users} tone="teal" hint="Across all departments" />
        <StatCard title="Active" value={stats.active} icon={UserCheck} tone="emerald" hint="Currently working" />
        <StatCard title="On Leave" value={stats.onLeave} icon={CalendarOff} tone="amber" hint="Temporary absence" />
        <StatCard title="Total Payroll" value={fmtCurrency(stats.payroll)} icon={Wallet} tone="violet" hint="Monthly sum" />
      </div>

      <DataTable
        columns={columns}
        rows={filtered}
        loading={isLoading}
        rowKey={(s) => s.id}
        searchable
        searchValue={q}
        onSearchChange={setQ}
        searchPlaceholder="Search by name, ID, phone, email…"
        emptyTitle="No staff found"
        emptyDescription="Add your first staff member to get started."
        filters={
          <>
            <Select value={filters.role || 'all'} onValueChange={(v) => setFilters((f) => ({ ...f, role: v === 'all' ? '' : v }))}>
              <SelectTrigger className="h-9 w-[140px]"><SelectValue placeholder="Role" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Roles</SelectItem>
                {ROLES.map((r) => <SelectItem key={r} value={r}>{r}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={filters.departmentId || 'all'} onValueChange={(v) => setFilters((f) => ({ ...f, departmentId: v === 'all' ? '' : v }))}>
              <SelectTrigger className="h-9 w-[160px]"><SelectValue placeholder="Department" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Departments</SelectItem>
                {departments.map((d) => <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={filters.status || 'all'} onValueChange={(v) => setFilters((f) => ({ ...f, status: v === 'all' ? '' : v }))}>
              <SelectTrigger className="h-9 w-[130px]"><SelectValue placeholder="Status" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                {STATUSES.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
              </SelectContent>
            </Select>
          </>
        }
      />

      {/* Add/Edit Dialog */}
      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit Staff Member' : 'Add New Staff Member'}</DialogTitle>
            <DialogDescription>{editing ? 'Update staff information below.' : 'Fill in the details to register a new staff member.'}</DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-2 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2">
              <Label>Full Name *</Label>
              <Input value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} placeholder="e.g. Ayesha Khan" />
            </div>
            <div className="space-y-1.5">
              <Label>Role</Label>
              <Select value={form.role} onValueChange={(v) => setForm((f) => ({ ...f, role: v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{ROLES.map((r) => <SelectItem key={r} value={r}>{r}</SelectItem>)}</SelectContent>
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
            <div className="space-y-1.5">
              <Label>Phone</Label>
              <Input value={form.phone} onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))} placeholder="+92 3xx xxxxxxx" />
            </div>
            <div className="space-y-1.5">
              <Label>Email</Label>
              <Input type="email" value={form.email} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} placeholder="staff@careplus.pk" />
            </div>
            <div className="space-y-1.5">
              <Label>Joining Date</Label>
              <Input type="date" value={form.joiningDate} onChange={(e) => setForm((f) => ({ ...f, joiningDate: e.target.value }))} />
            </div>
            <div className="space-y-1.5">
              <Label>Salary (PKR)</Label>
              <Input type="number" min="0" value={form.salary} onChange={(e) => setForm((f) => ({ ...f, salary: e.target.value }))} placeholder="0" />
            </div>
            <div className="space-y-1.5">
              <Label>Status</Label>
              <Select value={form.status} onValueChange={(v) => setForm((f) => ({ ...f, status: v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{STATUSES.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label>Address</Label>
              <Textarea rows={2} value={form.address} onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))} />
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label>Avatar Color</Label>
              <div className="flex flex-wrap gap-2">
                {COLOR_PRESETS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setForm((f) => ({ ...f, avatarColor: c }))}
                    className={`size-9 rounded-full border-2 transition-transform hover:scale-110 ${form.avatarColor === c ? 'border-foreground ring-2 ring-foreground/20' : 'border-transparent'}`}
                    style={{ backgroundColor: c }}
                    aria-label={`Pick color ${c}`}
                  />
                ))}
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setFormOpen(false)}>Cancel</Button>
            <Button onClick={submit} disabled={createMut.isPending || updateMut.isPending}>
              {editing ? 'Save Changes' : 'Add Staff'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!deleteId}
        onOpenChange={(v) => !v && setDeleteId(null)}
        title="Delete Staff Member"
        description="This will permanently remove the staff record. This action cannot be undone."
        confirmLabel="Delete"
        onConfirm={() => deleteId && deleteMut.mutate(deleteId)}
      />
    </div>
  )
}
