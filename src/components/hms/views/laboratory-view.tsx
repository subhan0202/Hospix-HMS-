'use client'

import { useMemo, useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { apiFetch, qs } from '@/lib/api'
import type { LabTest, Patient, Doctor } from '@/lib/types'
import { fmtCurrency, fmtDate, fmtDateInput } from '@/lib/format'
import { PageHeader } from '@/components/hms/page-header'
import { DataTable, type Column } from '@/components/hms/data-table'
import { StatCard } from '@/components/hms/stat-card'
import { ColorAvatar, InfoRow, SectionCard } from '@/components/hms/ui-bits'
import { ConfirmDialog } from '@/components/hms/confirm-dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog'
import { Plus, Pencil, Trash2, FlaskConical, FileText, Printer, Clock, CheckCircle2, Activity, Stethoscope } from 'lucide-react'
import { toast } from 'sonner'

const COMMON_TESTS = [
  'Complete Blood Count (CBC)',
  'Blood Glucose Fasting',
  'Lipid Profile',
  'Liver Function Test (LFT)',
  'Renal Function Test',
  'Thyroid Profile (T3 T4 TSH)',
  'HbA1c',
  'Urine Routine Examination',
  'COVID-19 PCR',
  'Dengue NS1 Antigen',
  'Chest X-Ray',
  'ECG',
  'Blood Grouping',
  'ESR',
  'Platelet Count',
]

const STATUSES = ['Pending', 'In Progress', 'Completed']

function todayInput(): string {
  return fmtDateInput(new Date())
}

const EMPTY_LAB: Record<string, string> = {
  testName: '',
  patientId: '',
  doctorId: '',
  date: todayInput(),
  status: 'Pending',
  result: '',
  referenceRange: '',
  notes: '',
  cost: '0',
}

const EMPTY_RESULT: Record<string, string> = {
  status: 'In Progress',
  result: '',
  referenceRange: '',
  notes: '',
}

type LabTestDetail = LabTest & {
  patient: {
    id: string
    patientNo: string
    fullName: string
    phone?: string
    gender?: string
    bloodGroup?: string
    age?: number | null
  }
  doctor?: { id: string; name: string; specialization?: string } | null
}

export function LaboratoryView() {
  const qc = useQueryClient()
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')

  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<LabTest | null>(null)
  const [form, setForm] = useState<Record<string, string>>(EMPTY_LAB)
  const [deleteId, setDeleteId] = useState<string | null>(null)

  const [resultOpen, setResultOpen] = useState(false)
  const [resultTest, setResultTest] = useState<LabTest | null>(null)
  const [resultForm, setResultForm] = useState<Record<string, string>>(EMPTY_RESULT)

  const [printLab, setPrintLab] = useState<LabTestDetail | null>(null)

  const testsQuery = useQuery({
    queryKey: ['lab-tests', search, statusFilter],
    queryFn: () =>
      apiFetch<LabTest[]>(`/api/lab-tests${qs({ q: search, status: statusFilter })}`),
  })
  const tests = testsQuery.data || []

  const { data: patients = [] } = useQuery({
    queryKey: ['patients-list'],
    queryFn: () => apiFetch<Patient[]>('/api/patients'),
  })
  const { data: doctors = [] } = useQuery({
    queryKey: ['doctors-list'],
    queryFn: () => apiFetch<Doctor[]>('/api/doctors'),
  })

  const stats = useMemo(() => {
    let pending = 0
    let inProgress = 0
    let completed = 0
    let revenue = 0
    for (const t of tests) {
      if (t.status === 'Pending') pending++
      else if (t.status === 'In Progress') inProgress++
      else if (t.status === 'Completed') {
        completed++
        revenue += Number(t.cost) || 0
      }
    }
    return { total: tests.length, pending, inProgress, completed, revenue }
  }, [tests])

  const createMut = useMutation({
    mutationFn: (data: Record<string, string>) => apiFetch('/api/lab-tests', { method: 'POST', json: data }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['lab-tests'] })
      qc.invalidateQueries({ queryKey: ['dashboard'] })
      toast.success('Lab test added successfully.')
      setFormOpen(false)
    },
    onError: (e: Error) => toast.error(e.message),
  })
  const updateMut = useMutation({
    mutationFn: (data: Record<string, string>) => apiFetch(`/api/lab-tests/${editing?.id}`, { method: 'PATCH', json: data }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['lab-tests'] })
      qc.invalidateQueries({ queryKey: ['dashboard'] })
      toast.success('Lab test updated successfully.')
      setFormOpen(false)
    },
    onError: (e: Error) => toast.error(e.message),
  })
  const deleteMut = useMutation({
    mutationFn: (id: string) => apiFetch(`/api/lab-tests/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['lab-tests'] })
      qc.invalidateQueries({ queryKey: ['dashboard'] })
      toast.success('Lab test deleted.')
      setDeleteId(null)
    },
    onError: (e: Error) => toast.error(e.message),
  })
  const resultMut = useMutation({
    mutationFn: (data: Record<string, string>) => apiFetch(`/api/lab-tests/${resultTest?.id}`, { method: 'PATCH', json: data }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['lab-tests'] })
      qc.invalidateQueries({ queryKey: ['dashboard'] })
      toast.success('Lab result saved successfully.')
      setResultOpen(false)
    },
    onError: (e: Error) => toast.error(e.message),
  })

  const openCreate = () => {
    setEditing(null)
    setForm({ ...EMPTY_LAB, date: todayInput() })
    setFormOpen(true)
  }
  const openEdit = (t: LabTest) => {
    setEditing(t)
    setForm({
      testName: t.testName,
      patientId: t.patientId,
      doctorId: t.doctorId || '',
      date: fmtDateInput(t.date),
      status: t.status,
      result: t.result,
      referenceRange: t.referenceRange,
      notes: t.notes,
      cost: String(t.cost ?? 0),
    })
    setFormOpen(true)
  }
  const submit = () => {
    if (!form.testName.trim()) {
      toast.error('Test name is required.')
      return
    }
    if (!form.patientId) {
      toast.error('Patient is required.')
      return
    }
    if (Number(form.cost) < 0) {
      toast.error('Cost cannot be negative.')
      return
    }
    if (editing) updateMut.mutate(form)
    else createMut.mutate(form)
  }

  const openResult = (t: LabTest) => {
    setResultTest(t)
    setResultForm({
      status: t.status === 'Pending' ? 'In Progress' : t.status,
      result: t.result || '',
      referenceRange: t.referenceRange || '',
      notes: t.notes || '',
    })
    setResultOpen(true)
  }
  const submitResult = () => {
    if (!resultForm.result.trim() && resultForm.status === 'Completed') {
      toast.error('Please enter a result before marking as completed.')
      return
    }
    resultMut.mutate(resultForm)
  }

  const handlePrint = async (t: LabTest) => {
    let detail: LabTestDetail = t as LabTestDetail
    try {
      const full = await apiFetch<LabTestDetail>(`/api/lab-tests/${t.id}`)
      // Merge: row data guarantees patient/doctor exist; full adds phone/gender/etc.
      detail = {
        ...t,
        ...full,
        patient: { ...t.patient, ...(full.patient || {}) } as LabTestDetail['patient'],
        doctor: full.doctor || t.doctor,
      }
    } catch {
      // Fall back to row data (sufficient for basic report).
      detail = t as LabTestDetail
    }
    setPrintLab(detail)
    setTimeout(() => window.print(), 80)
  }

  const columns: Column<LabTest>[] = [
    {
      key: 'test',
      header: 'Test',
      cell: (t) => (
        <div className="flex flex-col">
          <span className="font-medium">{t.testName}</span>
          <span className="text-xs text-muted-foreground">{t.testNo}</span>
        </div>
      ),
    },
    {
      key: 'patient',
      header: 'Patient',
      cell: (t) =>
        t.patient ? (
          <div className="flex items-center gap-2">
            <ColorAvatar name={t.patient.fullName} color="#0ea5a4" size="sm" />
            <div className="min-w-0">
              <p className="truncate text-sm font-medium">{t.patient.fullName}</p>
              <p className="text-xs text-muted-foreground">{t.patient.patientNo}</p>
            </div>
          </div>
        ) : (
          <span className="text-sm text-muted-foreground">—</span>
        ),
    },
    {
      key: 'doctor',
      header: 'Doctor',
      cell: (t) => <span className="text-sm">{t.doctor?.name || '—'}</span>,
      hideOnMobile: true,
    },
    {
      key: 'date',
      header: 'Date',
      cell: (t) => <span className="text-sm text-muted-foreground">{fmtDate(t.date)}</span>,
      hideOnMobile: true,
    },
    {
      key: 'cost',
      header: 'Cost',
      cell: (t) => <span className="font-medium tabular-nums">{fmtCurrency(t.cost)}</span>,
      hideOnMobile: true,
    },
    {
      key: 'status',
      header: 'Status',
      cell: (t) => <StatusPill status={t.status} />,
    },
    {
      key: 'actions',
      header: '',
      className: 'text-right',
      cell: (t) => (
        <div className="flex justify-end gap-1">
          {(t.status === 'Pending' || t.status === 'In Progress') && (
            <Button variant="outline" size="sm" className="h-8" onClick={(e) => { e.stopPropagation(); openResult(t) }}>
              <FileText className="mr-1.5 size-3.5" /> Result
            </Button>
          )}
          {t.status === 'Completed' && (
            <Button variant="ghost" size="icon" className="size-8" title="Print report" onClick={(e) => { e.stopPropagation(); handlePrint(t) }}>
              <Printer className="size-4" />
            </Button>
          )}
          <Button variant="ghost" size="icon" className="size-8" onClick={(e) => { e.stopPropagation(); openEdit(t) }}>
            <Pencil className="size-4" />
          </Button>
          <Button variant="ghost" size="icon" className="size-8 text-rose-600 hover:text-rose-700" onClick={(e) => { e.stopPropagation(); setDeleteId(t.id) }}>
            <Trash2 className="size-4" />
          </Button>
        </div>
      ),
    },
  ]

  return (
    <>
      <div className={printLab ? 'no-print' : ''}>
        <div className="space-y-5">
          <PageHeader
            title="Laboratory"
            description={`${stats.total} test${stats.total !== 1 ? 's' : ''} · ${stats.completed} completed`}
            breadcrumb={[{ label: 'Home' }, { label: 'Laboratory' }]}
            actions={
              <Button onClick={openCreate}>
                <Plus className="mr-1.5 size-4" /> Add Lab Test
              </Button>
            }
          />

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
            <StatCard title="Total Tests" value={stats.total} icon={FlaskConical} tone="teal" />
            <StatCard title="Pending" value={stats.pending} icon={Clock} tone="amber" />
            <StatCard title="In Progress" value={stats.inProgress} icon={Activity} tone="sky" />
            <StatCard title="Completed" value={stats.completed} icon={CheckCircle2} tone="emerald" />
            <StatCard title="Lab Revenue" value={fmtCurrency(stats.revenue)} icon={Stethoscope} tone="violet" hint="From completed tests" />
          </div>

          <DataTable
            columns={columns}
            rows={tests}
            loading={testsQuery.isLoading}
            rowKey={(t) => t.id}
            searchValue={search}
            onSearchChange={setSearch}
            searchPlaceholder="Search by test name, ID, patient…"
            emptyTitle="No lab tests found"
            emptyDescription="Add your first lab test to get started."
            filters={
              <Select value={statusFilter || 'all'} onValueChange={(v) => setStatusFilter(v === 'all' ? '' : v)}>
                <SelectTrigger className="h-9 w-[150px]">
                  <SelectValue placeholder="Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Status</SelectItem>
                  {STATUSES.map((s) => (
                    <SelectItem key={s} value={s}>{s}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            }
          />

          {/* Add/Edit Lab Test Dialog */}
          <Dialog open={formOpen} onOpenChange={setFormOpen}>
            <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
              <DialogHeader>
                <DialogTitle>{editing ? 'Edit Lab Test' : 'Add New Lab Test'}</DialogTitle>
                <DialogDescription>
                  {editing ? 'Update lab test information below.' : 'Fill in the details to register a new lab test.'}
                </DialogDescription>
              </DialogHeader>
              <div className="grid gap-4 py-2 sm:grid-cols-2">
                <div className="space-y-1.5 sm:col-span-2">
                  <Label>Test Name *</Label>
                  <Input
                    list="common-tests-list"
                    value={form.testName}
                    onChange={(e) => setForm((f) => ({ ...f, testName: e.target.value }))}
                    placeholder="Type or select a test"
                  />
                  <datalist id="common-tests-list">
                    {COMMON_TESTS.map((t) => (
                      <option key={t} value={t} />
                    ))}
                  </datalist>
                </div>
                <div className="space-y-1.5">
                  <Label>Patient *</Label>
                  <Select value={form.patientId || 'none'} onValueChange={(v) => setForm((f) => ({ ...f, patientId: v === 'none' ? '' : v }))} disabled={!!editing}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select patient" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">— Select —</SelectItem>
                      {patients.map((p) => (
                        <SelectItem key={p.id} value={p.id}>{p.fullName} · {p.patientNo}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>Doctor</Label>
                  <Select value={form.doctorId || 'none'} onValueChange={(v) => setForm((f) => ({ ...f, doctorId: v === 'none' ? '' : v }))}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select doctor" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">— None —</SelectItem>
                      {doctors.map((d) => (
                        <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>Date</Label>
                  <Input type="date" value={form.date} onChange={(e) => setForm((f) => ({ ...f, date: e.target.value }))} disabled={!!editing} />
                </div>
                <div className="space-y-1.5">
                  <Label>Status</Label>
                  <Select value={form.status} onValueChange={(v) => setForm((f) => ({ ...f, status: v }))}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {STATUSES.map((s) => (
                        <SelectItem key={s} value={s}>{s}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <Field label="Cost (PKR)" type="number" value={form.cost} onChange={(v) => setForm((f) => ({ ...f, cost: v }))} />
                <Field label="Reference Range" value={form.referenceRange} onChange={(v) => setForm((f) => ({ ...f, referenceRange: v }))} placeholder="e.g. 70-100 mg/dL" />
                <div className="space-y-1.5 sm:col-span-2">
                  <Label>Result</Label>
                  <Textarea rows={2} value={form.result} onChange={(e) => setForm((f) => ({ ...f, result: e.target.value }))} placeholder="Test result (if available)" />
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <Label>Notes</Label>
                  <Textarea rows={2} value={form.notes} onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))} placeholder="Additional notes for the lab technician" />
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setFormOpen(false)}>Cancel</Button>
                <Button onClick={submit} disabled={createMut.isPending || updateMut.isPending}>
                  {editing ? 'Save Changes' : 'Add Lab Test'}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>

          {/* Enter Result Dialog */}
          <Dialog open={resultOpen} onOpenChange={setResultOpen}>
            <DialogContent className="max-h-[90vh] max-w-xl overflow-y-auto">
              <DialogHeader>
                <DialogTitle>Enter Lab Result</DialogTitle>
                <DialogDescription>
                  {resultTest?.testName} · {resultTest?.testNo} · {resultTest?.patient?.fullName}
                </DialogDescription>
              </DialogHeader>
              <div className="grid gap-4 py-2">
                <div className="space-y-1.5">
                  <Label>Status</Label>
                  <Select value={resultForm.status} onValueChange={(v) => setResultForm((f) => ({ ...f, status: v }))}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="In Progress">In Progress</SelectItem>
                      <SelectItem value="Completed">Completed</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>Reference Range</Label>
                  <Input value={resultForm.referenceRange} onChange={(e) => setResultForm((f) => ({ ...f, referenceRange: e.target.value }))} placeholder="e.g. 70-100 mg/dL" />
                </div>
                <div className="space-y-1.5">
                  <Label>Result</Label>
                  <Textarea rows={4} value={resultForm.result} onChange={(e) => setResultForm((f) => ({ ...f, result: e.target.value }))} placeholder="Enter the test result / findings" />
                </div>
                <div className="space-y-1.5">
                  <Label>Notes</Label>
                  <Textarea rows={2} value={resultForm.notes} onChange={(e) => setResultForm((f) => ({ ...f, notes: e.target.value }))} placeholder="Pathologist remarks" />
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setResultOpen(false)}>Cancel</Button>
                <Button onClick={submitResult} disabled={resultMut.isPending}>Save Result</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>

          <ConfirmDialog
            open={!!deleteId}
            onOpenChange={(v) => !v && setDeleteId(null)}
            title="Delete Lab Test"
            description="This will permanently remove the lab test record. This action cannot be undone."
            confirmLabel="Delete"
            onConfirm={() => { if (deleteId) deleteMut.mutate(deleteId) }}
          />
        </div>
      </div>

      {printLab && <LabReport test={printLab} />}
    </>
  )
}

function StatusPill({ status }: { status: string }) {
  const cls =
    status === 'Completed'
      ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
      : status === 'In Progress'
        ? 'bg-sky-500/15 text-sky-700 dark:text-sky-300'
        : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
  return <Badge variant="outline" className={cls}>{status}</Badge>
}

function LabReport({ test }: { test: LabTestDetail }) {
  const p = test.patient
  return (
    <div className="print-only">
      <div className="mx-auto max-w-3xl p-8 print-container">
        <div className="flex items-center justify-between border-b-2 border-teal-600 pb-4">
          <div>
            <h1 className="text-2xl font-bold text-teal-700">CarePlus Medical Center</h1>
            <p className="text-sm text-muted-foreground">Laboratory Report</p>
          </div>
          <div className="text-right text-xs text-muted-foreground">
            <p>{test.testNo}</p>
            <p>{fmtDate(test.date)}</p>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-2 gap-4 text-sm">
          <div className="space-y-1">
            <p><span className="font-semibold">Patient:</span> {p?.fullName || '—'}</p>
            <p><span className="font-semibold">Patient ID:</span> {p?.patientNo || '—'}</p>
            <p><span className="font-semibold">Gender:</span> {p?.gender || '—'}</p>
            <p><span className="font-semibold">Age:</span> {p?.age != null ? `${p.age} yrs` : '—'}</p>
            <p><span className="font-semibold">Blood Group:</span> {p?.bloodGroup || '—'}</p>
            <p><span className="font-semibold">Phone:</span> {p?.phone || '—'}</p>
          </div>
          <div className="space-y-1">
            <p><span className="font-semibold">Test:</span> {test.testName}</p>
            <p><span className="font-semibold">Test ID:</span> {test.testNo}</p>
            <p><span className="font-semibold">Date:</span> {fmtDate(test.date)}</p>
            <p><span className="font-semibold">Doctor:</span> {test.doctor?.name || '—'}</p>
            {test.doctor?.specialization && (
              <p><span className="font-semibold">Specialization:</span> {test.doctor.specialization}</p>
            )}
            <p><span className="font-semibold">Status:</span> {test.status}</p>
            <p><span className="font-semibold">Cost:</span> {fmtCurrency(test.cost)}</p>
          </div>
        </div>

        <div className="mt-6 border-t pt-4">
          <h3 className="text-base font-semibold">Result</h3>
          <p className="mt-1 whitespace-pre-wrap text-sm">
            {test.result || 'No result recorded.'}
          </p>
        </div>

        <div className="mt-4">
          <h3 className="text-base font-semibold">Reference Range</h3>
          <p className="mt-1 text-sm">{test.referenceRange || '—'}</p>
        </div>

        {test.notes && (
          <div className="mt-4">
            <h3 className="text-base font-semibold">Notes / Pathologist Remarks</h3>
            <p className="mt-1 whitespace-pre-wrap text-sm">{test.notes}</p>
          </div>
        )}

        <div className="mt-16 flex items-end justify-between text-xs text-muted-foreground">
          <div>
            <p>Report generated on {fmtDate(new Date())}</p>
            <p className="mt-1">CarePlus Medical Center · Laboratory Department</p>
          </div>
          <div className="text-center">
            <div className="w-56 border-t border-gray-400 pt-1">Pathologist Signature &amp; Stamp</div>
          </div>
        </div>
      </div>
    </div>
  )
}

function Field({
  label,
  value,
  onChange,
  placeholder,
  type = 'text',
}: {
  label: string
  value: string
  onChange: (v: string) => void
  placeholder?: string
  type?: string
}) {
  return (
    <div className="space-y-1.5">
      <Label>{label}</Label>
      <Input type={type} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} />
    </div>
  )
}
