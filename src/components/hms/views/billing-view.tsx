'use client'

import { useMemo, useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { apiFetch } from '@/lib/api'
import type { Invoice, InvoiceItem, Patient, Doctor } from '@/lib/types'
import { fmtCurrency, fmtDate, fmtDateInput } from '@/lib/format'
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
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import {
  Plus, Pencil, Trash2, Receipt, Printer, Wallet,
  TrendingUp, CircleDollarSign, BadgeDollarSign,
} from 'lucide-react'
import { toast } from 'sonner'

const ITEM_CATEGORIES = ['Consultation', 'Laboratory', 'Medicines', 'Room Charges', 'Bed Charges', 'Other']
const PAYMENT_STATUSES = ['Paid', 'Partially Paid', 'Pending'] as const

interface ItemForm {
  id: string
  description: string
  category: string
  quantity: string
  unitPrice: string
}

interface FormState {
  patientId: string
  doctorId: string
  date: string
  discount: string
  tax: string
  paidAmount: string
  notes: string
  items: ItemForm[]
}

let _itemCounter = 0
const makeItem = (): ItemForm => ({
  id: `item-${Date.now()}-${_itemCounter++}`,
  description: '',
  category: 'Consultation',
  quantity: '1',
  unitPrice: '0',
})

const EMPTY_FORM: FormState = {
  patientId: '',
  doctorId: '',
  date: '',
  discount: '0',
  tax: '0',
  paidAmount: '0',
  notes: '',
  items: [],
}

function lineTotal(it: ItemForm): number {
  return (Number(it.quantity) || 0) * (Number(it.unitPrice) || 0)
}

function computeTotals(form: FormState) {
  const subtotal = form.items.reduce((s, it) => s + lineTotal(it), 0)
  const discount = Math.max(0, Number(form.discount) || 0)
  const tax = Math.max(0, Number(form.tax) || 0)
  const total = Math.max(0, subtotal - discount + tax)
  const paid = Math.max(0, Number(form.paidAmount) || 0)
  const balance = Math.max(0, total - paid)
  const paymentStatus: string = paid <= 0 ? 'Pending' : paid < total ? 'Partially Paid' : 'Paid'
  return { subtotal, discount, tax, total, paid, balance, paymentStatus }
}

function itemsToForm(items: InvoiceItem[]): ItemForm[] {
  if (!items || items.length === 0) return [makeItem()]
  return items.map((it) => ({
    id: `item-${Date.now()}-${_itemCounter++}`,
    description: it.description,
    category: it.category || 'Other',
    quantity: String(it.quantity),
    unitPrice: String(it.unitPrice),
  }))
}

export function BillingView() {
  const qc = useQueryClient()
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Invoice | null>(null)
  const [form, setForm] = useState<FormState>(EMPTY_FORM)
  const [deleteId, setDeleteId] = useState<string | null>(null)
  const [detailId, setDetailId] = useState<string | null>(null)
  const [paymentInvoice, setPaymentInvoice] = useState<Invoice | null>(null)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')

  const { data: invoices = [], isLoading } = useQuery({
    queryKey: ['invoices', search, statusFilter],
    queryFn: () => {
      const params = new URLSearchParams()
      if (search) params.set('q', search)
      if (statusFilter) params.set('status', statusFilter)
      const qs = params.toString()
      return apiFetch<Invoice[]>(`/api/invoices${qs ? `?${qs}` : ''}`)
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

  const buildPayload = (data: FormState) => ({
    patientId: data.patientId,
    doctorId: data.doctorId || undefined,
    date: data.date || undefined,
    discount: Math.max(0, Number(data.discount) || 0),
    tax: Math.max(0, Number(data.tax) || 0),
    paidAmount: Math.max(0, Number(data.paidAmount) || 0),
    notes: data.notes,
    items: data.items
      .filter((it) => it.description.trim() !== '')
      .map((it) => ({
        description: it.description.trim(),
        category: it.category || 'Other',
        quantity: Number(it.quantity) || 1,
        unitPrice: Number(it.unitPrice) || 0,
      })),
  })

  const createMut = useMutation({
    mutationFn: (data: FormState) => apiFetch('/api/invoices', { method: 'POST', json: buildPayload(data) }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['invoices'] })
      qc.invalidateQueries({ queryKey: ['dashboard'] })
      toast.success('Invoice created successfully.')
      setFormOpen(false)
    },
    onError: (e: Error) => toast.error(e.message),
  })
  const updateMut = useMutation({
    mutationFn: (data: FormState) => apiFetch(`/api/invoices/${editing?.id}`, { method: 'PATCH', json: buildPayload(data) }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['invoices'] })
      qc.invalidateQueries({ queryKey: ['dashboard'] })
      toast.success('Invoice updated successfully.')
      setFormOpen(false)
    },
    onError: (e: Error) => toast.error(e.message),
  })
  const deleteMut = useMutation({
    mutationFn: (id: string) => apiFetch(`/api/invoices/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['invoices'] })
      qc.invalidateQueries({ queryKey: ['dashboard'] })
      toast.success('Invoice deleted.')
      setDeleteId(null)
    },
    onError: (e: Error) => toast.error(e.message),
  })
  const payMut = useMutation({
    mutationFn: ({ id, paidAmount, notes }: { id: string; paidAmount: number; notes?: string }) =>
      apiFetch(`/api/invoices/${id}`, { method: 'PATCH', json: { paidAmount, notes } }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['invoices'] })
      qc.invalidateQueries({ queryKey: ['dashboard'] })
      toast.success('Payment recorded successfully.')
      setPaymentInvoice(null)
    },
    onError: (e: Error) => toast.error(e.message),
  })

  const stats = useMemo(() => {
    const totalRevenue = invoices.reduce((s, i) => s + (i.total ?? 0), 0)
    const totalCollected = invoices.reduce((s, i) => s + (i.paidAmount ?? 0), 0)
    const outstanding = invoices.reduce((s, i) => s + (i.balance ?? 0), 0)
    return { count: invoices.length, totalRevenue, totalCollected, outstanding }
  }, [invoices])

  const totals = computeTotals(form)

  const openCreate = () => {
    setEditing(null)
    setForm({ ...EMPTY_FORM, date: fmtDateInput(new Date()), items: [makeItem()] })
    setFormOpen(true)
  }
  const openEdit = (inv: Invoice) => {
    setEditing(inv)
    setForm({
      patientId: inv.patientId,
      doctorId: inv.doctorId || '',
      date: fmtDateInput(inv.date),
      discount: String(inv.discount ?? 0),
      tax: String(inv.tax ?? 0),
      paidAmount: String(inv.paidAmount ?? 0),
      notes: inv.notes || '',
      items: itemsToForm(inv.items ?? []),
    })
    setFormOpen(true)
  }

  const updateItem = (id: string, field: keyof ItemForm, value: string) => {
    setForm((f) => ({ ...f, items: f.items.map((it) => (it.id === id ? { ...it, [field]: value } : it)) }))
  }
  const removeItem = (id: string) => {
    setForm((f) => ({ ...f, items: f.items.length > 1 ? f.items.filter((it) => it.id !== id) : f.items }))
  }
  const addItem = () => setForm((f) => ({ ...f, items: [...f.items, makeItem()] }))

  const submit = () => {
    if (!form.patientId) { toast.error('Patient is required.'); return }
    const validItems = form.items.filter((it) => it.description.trim() !== '')
    if (validItems.length === 0) { toast.error('At least one line item with a description is required.'); return }
    if (Number(form.discount) < 0) { toast.error('Discount cannot be negative.'); return }
    if (Number(form.tax) < 0) { toast.error('Tax cannot be negative.'); return }
    if (Number(form.paidAmount) < 0) { toast.error('Paid amount cannot be negative.'); return }
    if (editing) updateMut.mutate(form)
    else createMut.mutate(form)
  }

  const columns: Column<Invoice>[] = [
    {
      key: 'invoice',
      header: 'Invoice',
      cell: (inv) => (
        <button onClick={() => setDetailId(inv.id)} className="text-left">
          <p className="font-medium hover:text-primary">{inv.invoiceNo}</p>
          <p className="text-xs text-muted-foreground">{fmtDate(inv.date)}</p>
        </button>
      ),
    },
    {
      key: 'patient',
      header: 'Patient',
      cell: (inv) => (
        <div className="flex items-center gap-2">
          <ColorAvatar name={inv.patient?.fullName || '?'} color="#0ea5a4" size="sm" />
          <div className="min-w-0">
            <p className="truncate text-sm font-medium">{inv.patient?.fullName || '—'}</p>
            <p className="text-xs text-muted-foreground">{inv.patient?.patientNo}</p>
          </div>
        </div>
      ),
    },
    { key: 'doctor', header: 'Doctor', cell: (inv) => <span className="text-sm">{inv.doctor?.name || '—'}</span>, hideOnMobile: true },
    { key: 'total', header: 'Total', cell: (inv) => <span className="font-semibold tabular-nums">{fmtCurrency(inv.total ?? 0)}</span>, hideOnMobile: true },
    { key: 'paid', header: 'Paid', cell: (inv) => <span className="text-sm tabular-nums">{fmtCurrency(inv.paidAmount ?? 0)}</span>, hideOnMobile: true },
    {
      key: 'balance',
      header: 'Balance',
      cell: (inv) => (
        <span className={`text-sm font-medium tabular-nums ${(inv.balance ?? 0) > 0 ? 'text-rose-600' : 'text-emerald-600'}`}>
          {fmtCurrency(inv.balance ?? 0)}
        </span>
      ),
      hideOnMobile: true,
    },
    { key: 'status', header: 'Status', cell: (inv) => <StatusBadge status={inv.paymentStatus} /> },
    {
      key: 'actions',
      header: '',
      className: 'text-right',
      cell: (inv) => (
        <div className="flex justify-end gap-1 no-print">
          <Button variant="ghost" size="icon" className="size-8" title="Record Payment" onClick={(e) => { e.stopPropagation(); setPaymentInvoice(inv) }}>
            <Wallet className="size-4" />
          </Button>
          <Button variant="ghost" size="icon" className="size-8" title="Edit" onClick={(e) => { e.stopPropagation(); openEdit(inv) }}>
            <Pencil className="size-4" />
          </Button>
          <Button variant="ghost" size="icon" className="size-8 text-rose-600 hover:text-rose-700" title="Delete" onClick={(e) => { e.stopPropagation(); setDeleteId(inv.id) }}>
            <Trash2 className="size-4" />
          </Button>
        </div>
      ),
    },
  ]

  return (
    <div className="space-y-5">
      <PageHeader
        title="Billing"
        description={`${stats.count} invoice${stats.count !== 1 ? 's' : ''} · ${fmtCurrency(stats.outstanding)} outstanding`}
        breadcrumb={[{ label: 'Home' }, { label: 'Billing' }]}
        actions={<Button onClick={openCreate}><Plus className="mr-1.5 size-4" /> Create Invoice</Button>}
      />

      {/* Stat cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard title="Total Invoices" value={stats.count} icon={Receipt} tone="teal" hint="All time" />
        <StatCard title="Total Revenue" value={fmtCurrency(stats.totalRevenue)} icon={TrendingUp} tone="cyan" hint="Gross billed" />
        <StatCard title="Total Collected" value={fmtCurrency(stats.totalCollected)} icon={CircleDollarSign} tone="emerald" hint="Payments received" />
        <StatCard
          title="Outstanding"
          value={fmtCurrency(stats.outstanding)}
          icon={BadgeDollarSign}
          tone="rose"
          hint="Click to filter pending"
          onClick={() => setStatusFilter((s) => (s === 'Pending' ? '' : 'Pending'))}
        />
      </div>

      <DataTable
        columns={columns}
        rows={invoices}
        loading={isLoading}
        rowKey={(inv) => inv.id}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search invoice no or patient…"
        emptyTitle="No invoices found"
        emptyDescription="Create your first invoice to start billing patients."
        onRowClick={(inv) => setDetailId(inv.id)}
        filters={
          <Select value={statusFilter || 'all'} onValueChange={(v) => setStatusFilter(v === 'all' ? '' : v)}>
            <SelectTrigger className="h-9 w-[160px]"><SelectValue placeholder="Payment Status" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Status</SelectItem>
              {PAYMENT_STATUSES.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
            </SelectContent>
          </Select>
        }
      />

      {/* Create/Edit Invoice Dialog */}
      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-h-[92vh] max-w-3xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><Receipt className="size-5" /> {editing ? 'Edit Invoice' : 'Create New Invoice'}</DialogTitle>
            <DialogDescription>{editing ? 'Update invoice details and line items below.' : 'Build an invoice with line items. Totals and payment status update live.'}</DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-1">
            {/* Top: patient / doctor / date */}
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label>Patient *</Label>
                <Select value={form.patientId || 'none'} onValueChange={(v) => setForm((f) => ({ ...f, patientId: v === 'none' ? '' : v }))}>
                  <SelectTrigger><SelectValue placeholder="Select patient" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">— Select —</SelectItem>
                    {patients.map((p) => <SelectItem key={p.id} value={p.id}>{p.fullName} ({p.patientNo})</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Doctor</Label>
                <Select value={form.doctorId || 'none'} onValueChange={(v) => setForm((f) => ({ ...f, doctorId: v === 'none' ? '' : v }))}>
                  <SelectTrigger><SelectValue placeholder="Optional" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">— None —</SelectItem>
                    {doctors.map((d) => <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Date</Label>
                <Input type="date" value={form.date} onChange={(e) => setForm((f) => ({ ...f, date: e.target.value }))} />
              </div>
            </div>

            {/* Items editor */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label className="text-sm font-semibold">Line Items</Label>
                <Button type="button" variant="outline" size="sm" onClick={addItem}><Plus className="mr-1.5 size-4" /> Add Item</Button>
              </div>
              <div className="space-y-2">
                {form.items.map((it, idx) => (
                  <div key={it.id} className="rounded-lg border p-3">
                    <div className="flex items-start gap-2">
                      <span className="mt-2 w-5 shrink-0 text-xs font-medium text-muted-foreground">#{idx + 1}</span>
                      <div className="grid flex-1 gap-2 sm:grid-cols-2">
                        <Input placeholder="Description *" value={it.description} onChange={(e) => updateItem(it.id, 'description', e.target.value)} />
                        <Select value={it.category} onValueChange={(v) => updateItem(it.id, 'category', v)}>
                          <SelectTrigger><SelectValue /></SelectTrigger>
                          <SelectContent>
                            {ITEM_CATEGORIES.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                          </SelectContent>
                        </Select>
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="size-9 shrink-0 text-rose-600 hover:text-rose-700"
                        disabled={form.items.length === 1}
                        onClick={() => removeItem(it.id)}
                        title="Remove item"
                      >
                        <Trash2 className="size-4" />
                      </Button>
                    </div>
                    <div className="mt-2 grid gap-2 pl-7 sm:grid-cols-3">
                      <div className="space-y-1">
                        <Label className="text-xs text-muted-foreground">Qty</Label>
                        <Input type="number" min="0" value={it.quantity} onChange={(e) => updateItem(it.id, 'quantity', e.target.value)} />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs text-muted-foreground">Unit Price</Label>
                        <Input type="number" min="0" value={it.unitPrice} onChange={(e) => updateItem(it.id, 'unitPrice', e.target.value)} />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs text-muted-foreground">Amount</Label>
                        <div className="flex h-9 items-center rounded-md border bg-muted/40 px-3 text-sm font-medium tabular-nums">{fmtCurrency(lineTotal(it))}</div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Discount / Tax / Paid / Notes + Live totals */}
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1.5">
                    <Label className="text-xs">Discount</Label>
                    <Input type="number" min="0" value={form.discount} onChange={(e) => setForm((f) => ({ ...f, discount: e.target.value }))} />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs">Tax</Label>
                    <Input type="number" min="0" value={form.tax} onChange={(e) => setForm((f) => ({ ...f, tax: e.target.value }))} />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">Paid Amount</Label>
                  <Input type="number" min="0" value={form.paidAmount} onChange={(e) => setForm((f) => ({ ...f, paidAmount: e.target.value }))} />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">Notes</Label>
                  <Textarea rows={2} value={form.notes} onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))} placeholder="Payment terms, receipt reference, etc." />
                </div>
              </div>

              <div className="rounded-lg border bg-muted/30 p-4">
                <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Summary</p>
                <div className="space-y-1.5 text-sm">
                  <div className="flex justify-between"><span className="text-muted-foreground">Subtotal</span><span className="font-medium tabular-nums">{fmtCurrency(totals.subtotal)}</span></div>
                  <div className="flex justify-between"><span className="text-muted-foreground">Discount</span><span className="font-medium tabular-nums">− {fmtCurrency(totals.discount)}</span></div>
                  <div className="flex justify-between"><span className="text-muted-foreground">Tax</span><span className="font-medium tabular-nums">+ {fmtCurrency(totals.tax)}</span></div>
                  <div className="flex justify-between border-t pt-2 text-base font-bold"><span>Total</span><span className="tabular-nums">{fmtCurrency(totals.total)}</span></div>
                  <div className="flex justify-between"><span className="text-muted-foreground">Paid</span><span className="font-medium tabular-nums">{fmtCurrency(totals.paid)}</span></div>
                  <div className="flex justify-between"><span className="text-muted-foreground">Balance</span><span className={`font-medium tabular-nums ${totals.balance > 0 ? 'text-rose-600' : 'text-emerald-600'}`}>{fmtCurrency(totals.balance)}</span></div>
                  <div className="flex items-center justify-between border-t pt-2"><span className="text-muted-foreground">Status</span><StatusBadge status={totals.paymentStatus} /></div>
                </div>
              </div>
            </div>
          </div>

          <DialogFooter className="no-print">
            <Button variant="outline" onClick={() => setFormOpen(false)}>Cancel</Button>
            <Button onClick={submit} disabled={createMut.isPending || updateMut.isPending}>
              {editing ? 'Save Changes' : 'Create Invoice'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Record Payment Dialog — remounts per invoice via key for fresh state */}
      <RecordPaymentDialog
        key={paymentInvoice?.id ?? 'closed'}
        invoice={paymentInvoice}
        loading={payMut.isPending}
        onClose={() => setPaymentInvoice(null)}
        onConfirm={(amount, mode, notes) => {
          if (!paymentInvoice) return
          const currentPaid = paymentInvoice.paidAmount ?? 0
          const newPaid = mode === 'add' ? currentPaid + amount : amount
          payMut.mutate({ id: paymentInvoice.id, paidAmount: newPaid, notes })
        }}
      />

      {/* Invoice Detail + Printable */}
      <InvoiceDetailDialog
        id={detailId}
        onClose={() => setDetailId(null)}
        onEdit={(inv) => { setDetailId(null); openEdit(inv) }}
      />

      {/* Delete confirm */}
      <ConfirmDialog
        open={!!deleteId}
        onOpenChange={(v) => !v && setDeleteId(null)}
        title="Delete Invoice"
        description="This will permanently remove the invoice and all its line items. This action cannot be undone."
        confirmLabel="Delete"
        onConfirm={() => deleteId && deleteMut.mutate(deleteId)}
      />
    </div>
  )
}

/* ----------------------------- Record Payment ---------------------------- */

function RecordPaymentDialog({
  invoice,
  loading,
  onClose,
  onConfirm,
}: {
  invoice: Invoice | null
  loading: boolean
  onClose: () => void
  onConfirm: (amount: number, mode: 'add' | 'set', notes: string) => void
}) {
  // Parent passes key={invoice?.id ?? 'closed'} so the component remounts
  // with fresh state whenever a new invoice is opened.
  const [amount, setAmount] = useState(String(invoice?.balance ?? 0))
  const [mode, setMode] = useState<'add' | 'set'>('add')
  const [notes, setNotes] = useState('')

  const submit = () => {
    const n = Number(amount)
    if (!n || n <= 0 || isNaN(n)) { toast.error('Enter a valid amount greater than zero.'); return }
    onConfirm(n, mode, notes)
  }

  const projected = invoice
    ? mode === 'add'
      ? (invoice.paidAmount ?? 0) + (Number(amount) || 0)
      : (Number(amount) || 0)
    : 0

  return (
    <Dialog open={!!invoice} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2"><Wallet className="size-5" /> Record Payment</DialogTitle>
          <DialogDescription>
            Invoice {invoice?.invoiceNo} · Balance due {fmtCurrency(invoice?.balance ?? 0)}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3 py-1">
          <div className="space-y-1.5">
            <Label>Mode</Label>
            <Select value={mode} onValueChange={(v) => setMode(v as 'add' | 'set')}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="add">Add to existing paid ({fmtCurrency(invoice?.paidAmount ?? 0)})</SelectItem>
                <SelectItem value="set">Set absolute total paid</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Amount *</Label>
            <Input type="number" min="0" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0" />
          </div>
          <div className="space-y-1.5">
            <Label>Notes (optional)</Label>
            <Input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Cash / Card / Receipt no…" />
          </div>
          <div className="rounded-md border bg-muted/40 p-3 text-sm">
            <div className="flex justify-between"><span className="text-muted-foreground">Projected paid</span><span className="font-medium tabular-nums">{fmtCurrency(projected)}</span></div>
            <div className="flex justify-between"><span className="text-muted-foreground">Remaining balance</span><span className="font-medium tabular-nums">{fmtCurrency(Math.max(0, (invoice?.total ?? 0) - projected))}</span></div>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={submit} disabled={loading}><Wallet className="mr-1.5 size-4" /> Record Payment</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/* --------------------------- Invoice Detail (Print) ----------------------- */

function InvoiceDetailDialog({
  id,
  onClose,
  onEdit,
}: {
  id: string | null
  onClose: () => void
  onEdit: (inv: Invoice) => void
}) {
  const { data: inv, isLoading } = useQuery({
    queryKey: ['invoice', id],
    queryFn: () => apiFetch<Invoice>(`/api/invoices/${id}`),
    enabled: !!id,
  })

  return (
    <Dialog open={!!id} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-h-[92vh] max-w-3xl overflow-y-auto">
        <DialogHeader className="no-print">
          <DialogTitle className="flex items-center gap-2"><Receipt className="size-5" /> Invoice Detail</DialogTitle>
          <DialogDescription>Review the invoice below. Click Print to generate a printable copy.</DialogDescription>
        </DialogHeader>

        {isLoading || !inv ? (
          <div className="space-y-3 py-6">
            <Skeleton className="h-10 w-1/3" />
            <Skeleton className="h-40 w-full" />
            <Skeleton className="h-24 w-full" />
          </div>
        ) : (
          <div className="print-container">
            <PrintableInvoice inv={inv} />
            <div className="mt-4 flex flex-wrap justify-end gap-2 no-print">
              <Button variant="outline" onClick={() => onEdit(inv)}><Pencil className="mr-1.5 size-4" /> Edit</Button>
              <Button onClick={() => window.print()}><Printer className="mr-1.5 size-4" /> Print Invoice</Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}

function PrintableInvoice({ inv }: { inv: Invoice }) {
  const items = inv.items ?? []
  const subtotal = inv.subtotal ?? items.reduce((s, it) => s + it.quantity * it.unitPrice, 0)
  const total = inv.total ?? Math.max(0, subtotal - inv.discount + inv.tax)
  const balance = inv.balance ?? Math.max(0, total - inv.paidAmount)

  return (
    <div className="bg-white p-2 text-black">
      {/* Print-only style: hide everything except this printable area */}
      <style>{`@media print {
        body * { visibility: hidden !important; }
        .print-container, .print-container * { visibility: visible !important; }
        .print-container { position: absolute !important; left: 0 !important; top: 0 !important; width: 100% !important; max-width: none !important; max-height: none !important; margin: 0 !important; padding: 0 !important; overflow: visible !important; transform: none !important; }
        .no-print { display: none !important; }
        @page { margin: 16mm; }
      }`}</style>

      {/* Hospital header */}
      <div className="flex items-start justify-between border-b-2 border-teal-600 pb-4">
        <div>
          <h1 className="text-2xl font-bold text-teal-700">CarePlus Medical Center</h1>
          <p className="text-sm text-gray-600">123 Healthcare Avenue, Islamabad, Pakistan</p>
          <p className="text-sm text-gray-600">Phone: +92 51 2345678 · Email: info@careplus.pk</p>
        </div>
        <div className="text-right">
          <h2 className="text-xl font-bold uppercase tracking-wide text-teal-700">Invoice</h2>
          <p className="font-mono text-sm font-semibold">{inv.invoiceNo}</p>
          <p className="text-sm text-gray-600">Date: {fmtDate(inv.date)}</p>
        </div>
      </div>

      {/* Bill to / doctor */}
      <div className="grid grid-cols-2 gap-4 py-4 text-sm">
        <div>
          <p className="mb-1 text-xs font-semibold uppercase text-gray-500">Billed To</p>
          <p className="font-semibold">{inv.patient?.fullName || '—'}</p>
          <p className="text-gray-700">{inv.patient?.patientNo}</p>
          {inv.patient?.phone ? <p className="text-gray-700">{inv.patient.phone}</p> : null}
          {inv.patient?.address ? <p className="text-gray-600">{inv.patient.address}</p> : null}
        </div>
        <div className="text-right">
          <p className="mb-1 text-xs font-semibold uppercase text-gray-500">Attending Doctor</p>
          <p className="font-semibold">{inv.doctor?.name || '—'}</p>
          {inv.doctor?.specialization ? <p className="text-gray-600">{inv.doctor.specialization}</p> : null}
        </div>
      </div>

      {/* Items table */}
      <div className="overflow-hidden rounded border">
        <Table>
          <TableHeader>
            <TableRow className="border-b bg-teal-50">
              <TableHead className="w-10">#</TableHead>
              <TableHead>Description</TableHead>
              <TableHead className="w-32">Category</TableHead>
              <TableHead className="w-16 text-right">Qty</TableHead>
              <TableHead className="w-28 text-right">Unit Price</TableHead>
              <TableHead className="w-28 text-right">Amount</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.length === 0 ? (
              <TableRow><TableCell colSpan={6} className="py-4 text-center text-gray-500">No items</TableCell></TableRow>
            ) : items.map((it, i) => (
              <TableRow key={it.id} className="border-b last:border-0">
                <TableCell>{i + 1}</TableCell>
                <TableCell className="font-medium">{it.description}</TableCell>
                <TableCell className="text-gray-600">{it.category}</TableCell>
                <TableCell className="text-right tabular-nums">{it.quantity}</TableCell>
                <TableCell className="text-right tabular-nums">{fmtCurrency(it.unitPrice)}</TableCell>
                <TableCell className="text-right font-medium tabular-nums">{fmtCurrency(it.quantity * it.unitPrice)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      {/* Totals */}
      <div className="mt-4 flex justify-end">
        <div className="w-full max-w-xs space-y-1.5 text-sm">
          <div className="flex justify-between"><span className="text-gray-600">Subtotal</span><span className="tabular-nums">{fmtCurrency(subtotal)}</span></div>
          <div className="flex justify-between"><span className="text-gray-600">Discount</span><span className="tabular-nums">− {fmtCurrency(inv.discount)}</span></div>
          <div className="flex justify-between"><span className="text-gray-600">Tax</span><span className="tabular-nums">+ {fmtCurrency(inv.tax)}</span></div>
          <div className="flex justify-between border-t pt-1.5 text-base font-bold"><span>Total</span><span className="tabular-nums">{fmtCurrency(total)}</span></div>
          <div className="flex justify-between"><span className="text-gray-600">Paid</span><span className="tabular-nums">{fmtCurrency(inv.paidAmount)}</span></div>
          <div className="flex justify-between"><span className="text-gray-600">Balance Due</span><span className="font-bold tabular-nums">{fmtCurrency(balance)}</span></div>
          <div className="flex items-center justify-between border-t pt-1.5"><span className="text-gray-600">Payment Status</span><span className="font-semibold uppercase">{inv.paymentStatus}</span></div>
        </div>
      </div>

      {/* Notes */}
      {inv.notes ? (
        <div className="mt-4 border-t pt-3 text-sm">
          <p className="text-xs font-semibold uppercase text-gray-500">Notes</p>
          <p className="whitespace-pre-wrap text-gray-700">{inv.notes}</p>
        </div>
      ) : null}

      {/* Footer */}
      <div className="mt-8 flex items-end justify-between border-t pt-6 text-sm">
        <div>
          <p className="font-medium text-gray-700">Thank you for choosing CarePlus Medical Center.</p>
          <p className="mt-0.5 text-xs text-gray-500">This is a computer-generated invoice and does not require a physical signature.</p>
        </div>
        <div className="text-right">
          <div className="mb-1 w-40 border-t border-gray-400" />
          <p className="text-xs text-gray-600">Authorized Signature</p>
        </div>
      </div>
    </div>
  )
}
