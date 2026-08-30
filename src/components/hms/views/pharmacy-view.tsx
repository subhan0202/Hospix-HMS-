'use client'

import { useMemo, useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { apiFetch, qs } from '@/lib/api'
import type { Medicine, Supplier } from '@/lib/types'
import { fmtCurrency, fmtDate, fmtDateInput, medicineExpiryStatus, medicineStockStatus } from '@/lib/format'
import { PageHeader } from '@/components/hms/page-header'
import { DataTable, type Column } from '@/components/hms/data-table'
import { StatCard } from '@/components/hms/stat-card'
import { ColorAvatar, InfoRow, SectionCard } from '@/components/hms/ui-bits'
import { ConfirmDialog } from '@/components/hms/confirm-dialog'
import { EmptyState } from '@/components/hms/empty-state'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Plus, Pencil, Trash2, Pill, AlertTriangle, Printer, Package, Truck, Phone, Mail, MapPin } from 'lucide-react'
import { toast } from 'sonner'

const CATEGORIES = [
  'Analgesic', 'Antibiotic', 'NSAID', 'PPI', 'Antidiabetic', 'Beta Blocker',
  'Statin', 'Bronchodilator', 'Syrup', 'Diuretic', 'Antimigraine', 'Anxiolytic', 'General',
]

const EMPTY_MED: Record<string, string> = {
  name: '',
  genericName: '',
  category: 'General',
  manufacturer: '',
  batchNo: '',
  expiryDate: '',
  purchasePrice: '0',
  salePrice: '0',
  quantity: '0',
  minStock: '10',
  supplierId: '',
}

const EMPTY_SUP: Record<string, string> = {
  name: '',
  phone: '',
  email: '',
  address: '',
}

export function PharmacyView() {
  const qc = useQueryClient()
  const [tab, setTab] = useState('medicines')
  const [search, setSearch] = useState('')
  const [filters, setFilters] = useState({ category: '', stock: '', expiry: '' })

  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Medicine | null>(null)
  const [form, setForm] = useState<Record<string, string>>(EMPTY_MED)
  const [deleteId, setDeleteId] = useState<string | null>(null)
  const [detailId, setDetailId] = useState<string | null>(null)
  const [printMed, setPrintMed] = useState<Medicine | null>(null)

  const [supOpen, setSupOpen] = useState(false)
  const [supForm, setSupForm] = useState<Record<string, string>>(EMPTY_SUP)

  const medsQuery = useQuery({
    queryKey: ['medicines', search, filters],
    queryFn: () =>
      apiFetch<Medicine[]>(
        `/api/medicines${qs({ q: search, category: filters.category, stock: filters.stock, expiry: filters.expiry })}`,
      ),
  })
  const meds = medsQuery.data || []

  const { data: suppliers = [], isLoading: suppliersLoading } = useQuery({
    queryKey: ['suppliers'],
    queryFn: () => apiFetch<Supplier[]>('/api/suppliers'),
  })

  const stats = useMemo(() => {
    let lowStock = 0
    let expired = 0
    let value = 0
    const lowItems: Medicine[] = []
    const expItems: Medicine[] = []
    for (const m of meds) {
      const es = m.expiryStatus || medicineExpiryStatus(m.expiryDate)
      const ss = m.stockStatus || medicineStockStatus(m.quantity, m.minStock)
      if (ss === 'low' || ss === 'out') {
        lowStock++
        lowItems.push(m)
      }
      if (es === 'expired') {
        expired++
        expItems.push(m)
      }
      value += (Number(m.quantity) || 0) * (Number(m.purchasePrice) || 0)
    }
    return { total: meds.length, lowStock, expired, value, lowItems, expItems }
  }, [meds])

  const createMut = useMutation({
    mutationFn: (data: Record<string, string>) => apiFetch('/api/medicines', { method: 'POST', json: data }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['medicines'] })
      qc.invalidateQueries({ queryKey: ['dashboard'] })
      toast.success('Medicine added successfully.')
      setFormOpen(false)
    },
    onError: (e: Error) => toast.error(e.message),
  })
  const updateMut = useMutation({
    mutationFn: (data: Record<string, string>) => apiFetch(`/api/medicines/${editing?.id}`, { method: 'PUT', json: data }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['medicines'] })
      qc.invalidateQueries({ queryKey: ['dashboard'] })
      toast.success('Medicine updated successfully.')
      setFormOpen(false)
    },
    onError: (e: Error) => toast.error(e.message),
  })
  const deleteMut = useMutation({
    mutationFn: (id: string) => apiFetch(`/api/medicines/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['medicines'] })
      qc.invalidateQueries({ queryKey: ['dashboard'] })
      toast.success('Medicine deleted.')
      setDeleteId(null)
    },
    onError: (e: Error) => toast.error(e.message),
  })
  const createSupMut = useMutation({
    mutationFn: (data: Record<string, string>) => apiFetch('/api/suppliers', { method: 'POST', json: data }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['suppliers'] })
      toast.success('Supplier added successfully.')
      setSupOpen(false)
    },
    onError: (e: Error) => toast.error(e.message),
  })

  const openCreate = () => {
    setEditing(null)
    setForm(EMPTY_MED)
    setFormOpen(true)
  }
  const openEdit = (m: Medicine) => {
    setEditing(m)
    setForm({
      name: m.name,
      genericName: m.genericName,
      category: m.category || 'General',
      manufacturer: m.manufacturer,
      batchNo: m.batchNo,
      expiryDate: fmtDateInput(m.expiryDate),
      purchasePrice: String(m.purchasePrice ?? 0),
      salePrice: String(m.salePrice ?? 0),
      quantity: String(m.quantity ?? 0),
      minStock: String(m.minStock ?? 10),
      supplierId: m.supplierId || '',
    })
    setFormOpen(true)
  }
  const submit = () => {
    if (!form.name.trim()) {
      toast.error('Medicine name is required.')
      return
    }
    if (Number(form.purchasePrice) < 0 || Number(form.salePrice) < 0) {
      toast.error('Prices cannot be negative.')
      return
    }
    if (Number(form.quantity) < 0) {
      toast.error('Quantity cannot be negative.')
      return
    }
    if (editing) updateMut.mutate(form)
    else createMut.mutate(form)
  }
  const submitSup = () => {
    if (!supForm.name.trim()) {
      toast.error('Supplier name is required.')
      return
    }
    createSupMut.mutate(supForm)
  }

  const detailMed = detailId ? meds.find((m) => m.id === detailId) || null : null

  const handlePrint = (m: Medicine) => {
    setPrintMed(m)
    setDetailId(null)
    setTimeout(() => window.print(), 60)
  }

  const columns: Column<Medicine>[] = [
    {
      key: 'name',
      header: 'Medicine',
      cell: (m) => (
        <button
          onClick={() => setDetailId(m.id)}
          className="flex flex-col items-start text-left"
        >
          <span className="font-medium hover:text-primary">{m.name}</span>
          <span className="text-xs text-muted-foreground">
            {m.genericName || '—'} · {m.medicineNo}
          </span>
        </button>
      ),
    },
    {
      key: 'category',
      header: 'Category',
      cell: (m) => <Badge variant="outline">{m.category || 'General'}</Badge>,
      hideOnMobile: true,
    },
    {
      key: 'manufacturer',
      header: 'Manufacturer',
      cell: (m) => <span className="text-sm">{m.manufacturer || '—'}</span>,
      hideOnMobile: true,
    },
    {
      key: 'batch',
      header: 'Batch',
      cell: (m) => <span className="font-mono text-xs">{m.batchNo || '—'}</span>,
      hideOnMobile: true,
    },
    {
      key: 'expiry',
      header: 'Expiry',
      cell: (m) => {
        const es = m.expiryStatus || medicineExpiryStatus(m.expiryDate)
        return (
          <div className="flex flex-col">
            <span className="text-sm">{fmtDate(m.expiryDate)}</span>
            {es === 'expired' && <span className="text-xs font-medium text-rose-600">Expired</span>}
            {es === 'soon' && <span className="text-xs font-medium text-amber-600">Expires soon</span>}
          </div>
        )
      },
    },
    {
      key: 'stock',
      header: 'Stock',
      cell: (m) => {
        const ss = m.stockStatus || medicineStockStatus(m.quantity, m.minStock)
        const color = ss === 'out' ? 'text-rose-600' : ss === 'low' ? 'text-amber-600' : 'text-emerald-600'
        return (
          <div className={`flex flex-col ${color}`}>
            <span className="font-medium tabular-nums">{m.quantity}</span>
            <span className="text-xs text-muted-foreground">min {m.minStock}</span>
          </div>
        )
      },
    },
    {
      key: 'price',
      header: 'Sale Price',
      cell: (m) => <span className="font-medium tabular-nums">{fmtCurrency(m.salePrice)}</span>,
      hideOnMobile: true,
    },
    {
      key: 'actions',
      header: '',
      className: 'text-right',
      cell: (m) => (
        <div className="flex justify-end gap-1">
          <Button variant="ghost" size="icon" className="size-8" onClick={(e) => { e.stopPropagation(); openEdit(m) }}>
            <Pencil className="size-4" />
          </Button>
          <Button variant="ghost" size="icon" className="size-8 text-rose-600 hover:text-rose-700" onClick={(e) => { e.stopPropagation(); setDeleteId(m.id) }}>
            <Trash2 className="size-4" />
          </Button>
        </div>
      ),
    },
  ]

  return (
    <>
      <div className={printMed ? 'no-print' : ''}>
        <div className="space-y-5">
          <PageHeader
            title="Pharmacy"
            description={`${stats.total} medicine${stats.total !== 1 ? 's' : ''} in inventory`}
            breadcrumb={[{ label: 'Home' }, { label: 'Pharmacy' }]}
            actions={
              <Button onClick={openCreate}>
                <Plus className="mr-1.5 size-4" /> Add Medicine
              </Button>
            }
          />

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard title="Total Medicines" value={stats.total} icon={Pill} tone="teal" />
            <StatCard title="Low Stock" value={stats.lowStock} icon={AlertTriangle} tone="amber" hint="Needs reordering" />
            <StatCard title="Expired" value={stats.expired} icon={AlertTriangle} tone="rose" hint="Should be discarded" />
            <StatCard title="Stock Value" value={fmtCurrency(stats.value)} icon={Package} tone="emerald" hint="At purchase price" />
          </div>

          {(stats.lowItems.length > 0 || stats.expItems.length > 0) && (
            <div className="space-y-3 rounded-lg border border-amber-200 bg-amber-50 p-4 dark:border-amber-900 dark:bg-amber-950/30">
              <div className="flex items-center gap-2 text-sm font-medium text-amber-800 dark:text-amber-300">
                <AlertTriangle className="size-4" /> Pharmacy Alerts
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                {stats.expItems.slice(0, 5).map((m) => (
                  <div key={m.id} className="flex items-center justify-between rounded-md bg-rose-500/10 px-3 py-2 text-sm">
                    <span className="font-medium">{m.name}</span>
                    <span className="text-xs text-rose-600 dark:text-rose-400">Expired {fmtDate(m.expiryDate)}</span>
                  </div>
                ))}
                {stats.lowItems.slice(0, 5).map((m) => (
                  <div key={m.id} className="flex items-center justify-between rounded-md bg-amber-500/10 px-3 py-2 text-sm">
                    <span className="font-medium">{m.name}</span>
                    <span className="text-xs text-amber-700 dark:text-amber-400">Stock: {m.quantity} (min {m.minStock})</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <Tabs value={tab} onValueChange={setTab}>
            <TabsList>
              <TabsTrigger value="medicines">
                <Pill className="mr-1.5 size-4" /> Medicines
              </TabsTrigger>
              <TabsTrigger value="suppliers">
                <Truck className="mr-1.5 size-4" /> Suppliers
              </TabsTrigger>
            </TabsList>

            <TabsContent value="medicines" className="mt-4">
              <DataTable
                columns={columns}
                rows={meds}
                loading={medsQuery.isLoading}
                rowKey={(m) => m.id}
                searchValue={search}
                onSearchChange={setSearch}
                searchPlaceholder="Search by name, generic, manufacturer, ID…"
                emptyTitle="No medicines found"
                emptyDescription="Add your first medicine to start tracking inventory."
                onRowClick={(m) => setDetailId(m.id)}
                filters={
                  <>
                    <Select value={filters.category || 'all'} onValueChange={(v) => setFilters((f) => ({ ...f, category: v === 'all' ? '' : v }))}>
                      <SelectTrigger className="h-9 w-[150px]">
                        <SelectValue placeholder="Category" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All Categories</SelectItem>
                        {CATEGORIES.map((c) => (
                          <SelectItem key={c} value={c}>{c}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Select value={filters.stock || 'all'} onValueChange={(v) => setFilters((f) => ({ ...f, stock: v === 'all' ? '' : v }))}>
                      <SelectTrigger className="h-9 w-[120px]">
                        <SelectValue placeholder="Stock" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All Stock</SelectItem>
                        <SelectItem value="low">Low</SelectItem>
                        <SelectItem value="out">Out</SelectItem>
                        <SelectItem value="ok">OK</SelectItem>
                      </SelectContent>
                    </Select>
                    <Select value={filters.expiry || 'all'} onValueChange={(v) => setFilters((f) => ({ ...f, expiry: v === 'all' ? '' : v }))}>
                      <SelectTrigger className="h-9 w-[130px]">
                        <SelectValue placeholder="Expiry" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All Expiry</SelectItem>
                        <SelectItem value="expired">Expired</SelectItem>
                        <SelectItem value="soon">Soon</SelectItem>
                        <SelectItem value="ok">OK</SelectItem>
                      </SelectContent>
                    </Select>
                  </>
                }
              />
            </TabsContent>

            <TabsContent value="suppliers" className="mt-4">
              <div className="mb-3 flex justify-end">
                <Button onClick={() => { setSupForm(EMPTY_SUP); setSupOpen(true) }}>
                  <Plus className="mr-1.5 size-4" /> Add Supplier
                </Button>
              </div>
              {suppliersLoading ? (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {Array.from({ length: 3 }).map((_, i) => (
                    <div key={i} className="h-32 animate-pulse rounded-lg bg-muted" />
                  ))}
                </div>
              ) : suppliers.length === 0 ? (
                <EmptyState title="No suppliers yet" description="Add a supplier to link with medicines." icon={Truck} />
              ) : (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {suppliers.map((s) => (
                    <SectionCard key={s.id}>
                      <div className="flex items-start gap-3">
                        <ColorAvatar name={s.name} color="#0ea5a4" size="md" />
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-medium">{s.name}</p>
                          <div className="mt-1 space-y-0.5 text-xs text-muted-foreground">
                            <p className="flex items-center gap-1.5">
                              <Phone className="size-3" /> {s.phone || '—'}
                            </p>
                            <p className="flex items-center gap-1.5">
                              <Mail className="size-3" /> {s.email || '—'}
                            </p>
                            <p className="flex items-center gap-1.5">
                              <MapPin className="size-3" /> {s.address || '—'}
                            </p>
                          </div>
                          <Badge variant="outline" className="mt-2">
                            {s._count?.medicines ?? 0} medicine{(s._count?.medicines ?? 0) !== 1 ? 's' : ''}
                          </Badge>
                        </div>
                      </div>
                    </SectionCard>
                  ))}
                </div>
              )}
            </TabsContent>
          </Tabs>

          {/* Add/Edit Medicine Dialog */}
          <Dialog open={formOpen} onOpenChange={setFormOpen}>
            <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
              <DialogHeader>
                <DialogTitle>{editing ? 'Edit Medicine' : 'Add New Medicine'}</DialogTitle>
                <DialogDescription>
                  {editing ? 'Update medicine information below.' : 'Fill in the medicine details to add it to the inventory.'}
                </DialogDescription>
              </DialogHeader>
              <div className="grid gap-4 py-2 sm:grid-cols-2">
                <Field label="Name *" value={form.name} onChange={(v) => setForm((f) => ({ ...f, name: v }))} />
                <Field label="Generic Name" value={form.genericName} onChange={(v) => setForm((f) => ({ ...f, genericName: v }))} placeholder="e.g. paracetamol" />
                <div className="space-y-1.5">
                  <Label>Category</Label>
                  <Select value={form.category} onValueChange={(v) => setForm((f) => ({ ...f, category: v }))}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {CATEGORIES.map((c) => (
                        <SelectItem key={c} value={c}>{c}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <Field label="Manufacturer" value={form.manufacturer} onChange={(v) => setForm((f) => ({ ...f, manufacturer: v }))} />
                <Field label="Batch No." value={form.batchNo} onChange={(v) => setForm((f) => ({ ...f, batchNo: v }))} />
                <div className="space-y-1.5">
                  <Label>Expiry Date</Label>
                  <Input type="date" value={form.expiryDate} onChange={(e) => setForm((f) => ({ ...f, expiryDate: e.target.value }))} />
                </div>
                <Field label="Purchase Price (PKR)" type="number" value={form.purchasePrice} onChange={(v) => setForm((f) => ({ ...f, purchasePrice: v }))} />
                <Field label="Sale Price (PKR)" type="number" value={form.salePrice} onChange={(v) => setForm((f) => ({ ...f, salePrice: v }))} />
                <Field label="Quantity" type="number" value={form.quantity} onChange={(v) => setForm((f) => ({ ...f, quantity: v }))} />
                <Field label="Min Stock" type="number" value={form.minStock} onChange={(v) => setForm((f) => ({ ...f, minStock: v }))} />
                <div className="space-y-1.5 sm:col-span-2">
                  <Label>Supplier</Label>
                  <Select value={form.supplierId || 'none'} onValueChange={(v) => setForm((f) => ({ ...f, supplierId: v === 'none' ? '' : v }))}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select supplier" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">— None —</SelectItem>
                      {suppliers.map((s) => (
                        <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setFormOpen(false)}>Cancel</Button>
                <Button onClick={submit} disabled={createMut.isPending || updateMut.isPending}>
                  {editing ? 'Save Changes' : 'Add Medicine'}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>

          {/* Add Supplier Dialog */}
          <Dialog open={supOpen} onOpenChange={setSupOpen}>
            <DialogContent className="max-h-[90vh] max-w-lg overflow-y-auto">
              <DialogHeader>
                <DialogTitle>Add Supplier</DialogTitle>
                <DialogDescription>Register a new medicine supplier.</DialogDescription>
              </DialogHeader>
              <div className="grid gap-4 py-2">
                <Field label="Supplier Name *" value={supForm.name} onChange={(v) => setSupForm((f) => ({ ...f, name: v }))} />
                <Field label="Phone" value={supForm.phone} onChange={(v) => setSupForm((f) => ({ ...f, phone: v }))} placeholder="+92 3xx xxxxxxx" />
                <Field label="Email" value={supForm.email} onChange={(v) => setSupForm((f) => ({ ...f, email: v }))} placeholder="supplier@email.com" />
                <div className="space-y-1.5">
                  <Label>Address</Label>
                  <Textarea rows={2} value={supForm.address} onChange={(e) => setSupForm((f) => ({ ...f, address: e.target.value }))} />
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setSupOpen(false)}>Cancel</Button>
                <Button onClick={submitSup} disabled={createSupMut.isPending}>Add Supplier</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>

          <ConfirmDialog
            open={!!deleteId}
            onOpenChange={(v) => !v && setDeleteId(null)}
            title="Delete Medicine"
            description="This will permanently remove the medicine from inventory. This action cannot be undone."
            confirmLabel="Delete"
            onConfirm={() => { if (deleteId) deleteMut.mutate(deleteId) }}
          />

          {detailMed && (
            <MedicineDetailDialog
              medicine={detailMed}
              onClose={() => setDetailId(null)}
              onEdit={(m) => {
                setDetailId(null)
                openEdit(m)
              }}
              onPrint={handlePrint}
            />
          )}
        </div>
      </div>

      {printMed && <MedicineReport medicine={printMed} />}
    </>
  )
}

function MedicineDetailDialog({
  medicine,
  onClose,
  onEdit,
  onPrint,
}: {
  medicine: Medicine
  onClose: () => void
  onEdit: (m: Medicine) => void
  onPrint: (m: Medicine) => void
}) {
  const es = medicine.expiryStatus || medicineExpiryStatus(medicine.expiryDate)
  const ss = medicine.stockStatus || medicineStockStatus(medicine.quantity, medicine.minStock)
  const expiryPill =
    es === 'expired'
      ? { label: 'Expired', cls: 'bg-rose-500/15 text-rose-700 dark:text-rose-300' }
      : es === 'soon'
        ? { label: 'Expires soon', cls: 'bg-amber-500/15 text-amber-700 dark:text-amber-300' }
        : { label: 'Valid', cls: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300' }
  const stockPill =
    ss === 'out'
      ? { label: 'Out of stock', cls: 'bg-rose-500/15 text-rose-700 dark:text-rose-300' }
      : ss === 'low'
        ? { label: 'Low stock', cls: 'bg-amber-500/15 text-amber-700 dark:text-amber-300' }
        : { label: 'In stock', cls: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300' }

  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <span className="flex size-9 items-center justify-center rounded-lg bg-teal-500/12 text-teal-600 dark:text-teal-400">
              <Pill className="size-5" />
            </span>
            <span>{medicine.name}</span>
          </DialogTitle>
          <DialogDescription>
            {medicine.medicineNo} · {medicine.genericName || 'No generic name'}
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-wrap gap-2">
          <Badge variant="outline" className={expiryPill.cls}>{expiryPill.label}</Badge>
          <Badge variant="outline" className={stockPill.cls}>{stockPill.label}</Badge>
          <Badge variant="outline">{medicine.category || 'General'}</Badge>
        </div>

        <SectionCard title="Details">
          <dl className="grid gap-x-6 gap-y-1 sm:grid-cols-2">
            <InfoRow label="Medicine No." value={medicine.medicineNo} />
            <InfoRow label="Generic Name" value={medicine.genericName} />
            <InfoRow label="Category" value={medicine.category} />
            <InfoRow label="Manufacturer" value={medicine.manufacturer} />
            <InfoRow label="Batch No." value={medicine.batchNo} />
            <InfoRow label="Expiry Date" value={fmtDate(medicine.expiryDate)} />
            <InfoRow label="Purchase Price" value={fmtCurrency(medicine.purchasePrice)} />
            <InfoRow label="Sale Price" value={fmtCurrency(medicine.salePrice)} />
            <InfoRow label="Quantity" value={String(medicine.quantity)} />
            <InfoRow label="Min Stock" value={String(medicine.minStock)} />
            <InfoRow label="Supplier" value={medicine.supplier?.name || '—'} />
            <InfoRow label="Stock Value" value={fmtCurrency((Number(medicine.quantity) || 0) * (Number(medicine.purchasePrice) || 0))} />
          </dl>
        </SectionCard>

        <DialogFooter>
          <Button variant="outline" onClick={() => onPrint(medicine)}>
            <Printer className="mr-1.5 size-4" /> Print
          </Button>
          <Button variant="outline" onClick={() => onEdit(medicine)}>
            <Pencil className="mr-1.5 size-4" /> Edit
          </Button>
          <Button onClick={onClose}>Close</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function MedicineReport({ medicine }: { medicine: Medicine }) {
  const es = medicine.expiryStatus || medicineExpiryStatus(medicine.expiryDate)
  const ss = medicine.stockStatus || medicineStockStatus(medicine.quantity, medicine.minStock)
  return (
    <div className="print-only">
      <div className="mx-auto max-w-2xl p-8 print-container">
        <div className="border-b-2 border-teal-600 pb-4 text-center">
          <h1 className="text-2xl font-bold text-teal-700">CarePlus Medical Center</h1>
          <p className="text-sm text-muted-foreground">Pharmacy Inventory Record</p>
        </div>

        <div className="mt-6">
          <h2 className="text-lg font-semibold">{medicine.name}</h2>
          <p className="text-sm text-muted-foreground">
            {medicine.medicineNo} · {medicine.genericName || 'No generic name'}
          </p>
        </div>

        <table className="mt-4 w-full text-sm">
          <tbody>
            <tr className="border-b"><td className="py-1.5 font-medium">Category</td><td>{medicine.category || 'General'}</td></tr>
            <tr className="border-b"><td className="py-1.5 font-medium">Manufacturer</td><td>{medicine.manufacturer || '—'}</td></tr>
            <tr className="border-b"><td className="py-1.5 font-medium">Batch No.</td><td>{medicine.batchNo || '—'}</td></tr>
            <tr className="border-b"><td className="py-1.5 font-medium">Expiry Date</td><td>{fmtDate(medicine.expiryDate)} ({es})</td></tr>
            <tr className="border-b"><td className="py-1.5 font-medium">Purchase Price</td><td>{fmtCurrency(medicine.purchasePrice)}</td></tr>
            <tr className="border-b"><td className="py-1.5 font-medium">Sale Price</td><td>{fmtCurrency(medicine.salePrice)}</td></tr>
            <tr className="border-b"><td className="py-1.5 font-medium">Quantity in Stock</td><td>{medicine.quantity} (min {medicine.minStock}) — {ss}</td></tr>
            <tr className="border-b"><td className="py-1.5 font-medium">Supplier</td><td>{medicine.supplier?.name || '—'}</td></tr>
            <tr className="border-b"><td className="py-1.5 font-medium">Stock Value</td><td>{fmtCurrency((Number(medicine.quantity) || 0) * (Number(medicine.purchasePrice) || 0))}</td></tr>
          </tbody>
        </table>

        <div className="mt-12 flex justify-end">
          <div className="text-center">
            <div className="w-48 border-t border-gray-400 pt-1 text-xs text-muted-foreground">
              Pharmacist Signature
            </div>
          </div>
        </div>

        <p className="mt-6 text-center text-xs text-muted-foreground">
          Generated on {fmtDate(new Date())} · CarePlus Medical Center Pharmacy
        </p>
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
