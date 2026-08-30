'use client'

import { useMemo, useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { apiFetch } from '@/lib/api'
import type { Room, Bed } from '@/lib/types'
import { fmtCurrency } from '@/lib/format'
import { cn } from '@/lib/utils'
import { PageHeader } from '@/components/hms/page-header'
import { StatCard } from '@/components/hms/stat-card'
import { ConfirmDialog } from '@/components/hms/confirm-dialog'
import { ColorAvatar, InfoRow, SectionCard } from '@/components/hms/ui-bits'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog'
import {
  DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu'
import { Skeleton } from '@/components/ui/skeleton'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import {
  Plus, BedDouble, Pencil, Trash2, MoreVertical, DoorOpen, Layers,
  CheckCircle2, XCircle, Clock, Wrench,
} from 'lucide-react'
import { toast } from 'sonner'

const ROOM_TYPES = ['General Ward', 'Semi Private', 'Private Room', 'ICU', 'Emergency']
const FLOORS = ['Ground', '1st', '2nd', '3rd', '4th', '5th']
const BED_STATUSES = ['Available', 'Occupied', 'Reserved', 'Maintenance']

interface RoomWithBeds extends Room {
  beds: Bed[]
  _count?: { beds: number }
}

const BED_TILE_CLASS: Record<string, string> = {
  Available: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-300/60 hover:border-emerald-400',
  Occupied: 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-300/60 hover:border-rose-400',
  Reserved: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-300/60 hover:border-amber-400',
  Maintenance: 'bg-muted text-muted-foreground border-border hover:border-muted-foreground/40',
}

const ROOM_TYPE_TONE: Record<string, string> = {
  'ICU': 'border-rose-200 bg-rose-50 dark:bg-rose-950/30 dark:border-rose-900',
  'Emergency': 'border-amber-200 bg-amber-50 dark:bg-amber-950/30 dark:border-amber-900',
  'Private Room': 'border-violet-200 bg-violet-50 dark:bg-violet-950/30 dark:border-violet-900',
  'Semi Private': 'border-cyan-200 bg-cyan-50 dark:bg-cyan-950/30 dark:border-cyan-900',
  'General Ward': 'border-teal-200 bg-teal-50 dark:bg-teal-950/30 dark:border-teal-900',
}

const EMPTY_ROOM = { roomNo: '', roomType: 'General Ward', floor: 'Ground', dailyCharge: '0', bedCount: '1' }

export function BedsView() {
  const qc = useQueryClient()
  const [filters, setFilters] = useState({ roomType: '', floor: '', status: '' })
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Room | null>(null)
  const [form, setForm] = useState<Record<string, string>>(EMPTY_ROOM)
  const [deleteRoom, setDeleteRoom] = useState<Room | null>(null)
  const [selectedBed, setSelectedBed] = useState<Bed | null>(null)
  const [bedStatus, setBedStatus] = useState('Available')

  const qs = `${filters.roomType ? `?roomType=${encodeURIComponent(filters.roomType)}` : ''}${filters.floor ? `${filters.roomType ? '&' : '?'}floor=${encodeURIComponent(filters.floor)}` : ''}`

  const { data: rooms = [], isLoading } = useQuery({
    queryKey: ['rooms', { roomType: filters.roomType, floor: filters.floor }],
    queryFn: () => apiFetch<RoomWithBeds[]>(`/api/rooms${qs}`),
  })

  // Compute status counts from all rooms' beds (respecting room/floor filter)
  const stats = useMemo(() => {
    let total = 0, available = 0, occupied = 0, reserved = 0, maintenance = 0
    for (const r of rooms) {
      for (const b of (r.beds || [])) {
        total++
        if (b.status === 'Available') available++
        else if (b.status === 'Occupied') occupied++
        else if (b.status === 'Reserved') reserved++
        else if (b.status === 'Maintenance') maintenance++
      }
    }
    return { total, available, occupied, reserved, maintenance }
  }, [rooms])

  // Filter beds by status (client-side)
  const visibleRooms = useMemo(() => {
    if (!filters.status) return rooms
    return rooms
      .map((r) => ({ ...r, beds: (r.beds || []).filter((b) => b.status === filters.status) }))
      .filter((r) => r.beds.length > 0)
  }, [rooms, filters.status])

  // Mutations
  const createRoomMut = useMutation({
    mutationFn: (data: Record<string, string>) => apiFetch('/api/rooms', { method: 'POST', json: data }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['rooms'] })
      qc.invalidateQueries({ queryKey: ['beds'] })
      qc.invalidateQueries({ queryKey: ['dashboard'] })
      toast.success('Room created with beds.')
      setFormOpen(false)
    },
    onError: (e: Error) => toast.error(e.message),
  })
  const updateRoomMut = useMutation({
    mutationFn: (data: Record<string, string>) => apiFetch(`/api/rooms/${editing?.id}`, { method: 'PUT', json: data }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['rooms'] })
      qc.invalidateQueries({ queryKey: ['dashboard'] })
      toast.success('Room updated.')
      setFormOpen(false)
    },
    onError: (e: Error) => toast.error(e.message),
  })
  const deleteRoomMut = useMutation({
    mutationFn: (id: string) => apiFetch(`/api/rooms/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['rooms'] })
      qc.invalidateQueries({ queryKey: ['beds'] })
      qc.invalidateQueries({ queryKey: ['dashboard'] })
      toast.success('Room deleted.')
      setDeleteRoom(null)
    },
    onError: (e: Error) => toast.error(e.message),
  })
  const updateBedMut = useMutation({
    mutationFn: (vars: { id: string; status: string }) => apiFetch('/api/beds', { method: 'PATCH', json: vars }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['rooms'] })
      qc.invalidateQueries({ queryKey: ['beds'] })
      qc.invalidateQueries({ queryKey: ['admissions'] })
      qc.invalidateQueries({ queryKey: ['dashboard'] })
      toast.success('Bed status updated.')
      setSelectedBed(null)
    },
    onError: (e: Error) => toast.error(e.message),
  })

  const openCreate = () => { setEditing(null); setForm(EMPTY_ROOM); setFormOpen(true) }
  const openEdit = (r: Room) => {
    setEditing(r)
    setForm({
      roomNo: r.roomNo, roomType: r.roomType, floor: r.floor,
      dailyCharge: String(r.dailyCharge ?? 0), bedCount: '1',
    })
    setFormOpen(true)
  }
  const submitRoom = () => {
    if (!form.roomNo.trim()) { toast.error('Room number is required.'); return }
    if (editing) {
      updateRoomMut.mutate({ roomNo: form.roomNo, roomType: form.roomType, floor: form.floor, dailyCharge: form.dailyCharge })
    } else {
      createRoomMut.mutate(form)
    }
  }

  const openBed = (b: Bed) => {
    setSelectedBed(b)
    setBedStatus(b.status)
  }
  const submitBed = () => {
    if (!selectedBed) return
    if (bedStatus === selectedBed.status) {
      toast.info('Bed status unchanged.')
      setSelectedBed(null)
      return
    }
    if (selectedBed.status === 'Occupied' && bedStatus !== 'Occupied') {
      toast.warning('Use the Admissions module to discharge or transfer an occupied bed.')
      return
    }
    updateBedMut.mutate({ id: selectedBed.id, status: bedStatus })
  }

  // Bed tile click target — opens popover/dialog
  return (
    <div className="space-y-5">
      <PageHeader
        title="Beds & Rooms"
        description={`${rooms.length} room${rooms.length !== 1 ? 's' : ''} · ${stats.total} beds · ${stats.available} available`}
        breadcrumb={[{ label: 'Home' }, { label: 'Beds & Rooms' }]}
        actions={<Button onClick={openCreate}><Plus className="mr-1.5 size-4" /> Add Room</Button>}
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <StatCard title="Total Beds" value={stats.total} icon={BedDouble} tone="teal" />
        <StatCard title="Available" value={stats.available} icon={CheckCircle2} tone="emerald" />
        <StatCard title="Occupied" value={stats.occupied} icon={XCircle} tone="rose" />
        <StatCard title="Reserved" value={stats.reserved} icon={Clock} tone="amber" />
        <StatCard title="Maintenance" value={stats.maintenance} icon={Wrench} tone="violet" />
      </div>

      {/* Filter Bar */}
      <Card>
        <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-end">
          <div className="flex flex-1 flex-wrap items-end gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs">Room Type</Label>
              <Select value={filters.roomType || 'all'} onValueChange={(v) => setFilters((f) => ({ ...f, roomType: v === 'all' ? '' : v }))}>
                <SelectTrigger className="h-9 w-[160px]"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Types</SelectItem>
                  {ROOM_TYPES.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Floor</Label>
              <Select value={filters.floor || 'all'} onValueChange={(v) => setFilters((f) => ({ ...f, floor: v === 'all' ? '' : v }))}>
                <SelectTrigger className="h-9 w-[140px]"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Floors</SelectItem>
                  {FLOORS.map((f) => <SelectItem key={f} value={f}>{f}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Bed Status</Label>
              <Select value={filters.status || 'all'} onValueChange={(v) => setFilters((f) => ({ ...f, status: v === 'all' ? '' : v }))}>
                <SelectTrigger className="h-9 w-[160px]"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Status</SelectItem>
                  {BED_STATUSES.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>
          {(filters.roomType || filters.floor || filters.status) && (
            <Button variant="ghost" size="sm" onClick={() => setFilters({ roomType: '', floor: '', status: '' })}>Reset</Button>
          )}
        </CardContent>
      </Card>

      {/* Legend */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs">
        <span className="font-medium text-muted-foreground">Legend:</span>
        {BED_STATUSES.map((s) => (
          <span key={s} className="flex items-center gap-1.5">
            <span className={cn('size-3 rounded border', BED_TILE_CLASS[s].split(' ').slice(0, 2).join(' '))} />
            <span>{s}</span>
          </span>
        ))}
      </div>

      {/* Bed grid grouped by room */}
      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-48" />)}
        </div>
      ) : visibleRooms.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <DoorOpen className="mx-auto mb-3 size-12 text-muted-foreground/50" />
            <p className="font-medium">No rooms or beds match your filters</p>
            <p className="mt-1 text-sm text-muted-foreground">Try clearing filters or adding a new room.</p>
            <Button className="mt-4" onClick={openCreate}><Plus className="mr-1.5 size-4" /> Add Room</Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {visibleRooms.map((r) => {
            const occCount = (r.beds || []).filter((b) => b.status === 'Occupied').length
            const toneClass = ROOM_TYPE_TONE[r.roomType] || ''
            return (
              <Card key={r.id} className={cn('overflow-hidden border', toneClass)}>
                <div className="flex items-start justify-between gap-2 border-b bg-card/70 p-4 backdrop-blur">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-semibold">Room {r.roomNo}</h3>
                      <Badge variant="secondary" className="text-xs">{r.roomType}</Badge>
                    </div>
                    <p className="mt-0.5 flex items-center gap-2 text-xs text-muted-foreground">
                      <Layers className="size-3" /> {r.floor} floor
                      <span>·</span>
                      <span>{fmtCurrency(r.dailyCharge)}/day</span>
                    </p>
                  </div>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon" className="size-8"><MoreVertical className="size-4" /></Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onClick={() => openEdit(r)}><Pencil className="mr-2 size-4" /> Edit Room</DropdownMenuItem>
                      <DropdownMenuItem className="text-rose-600 focus:text-rose-700" onClick={() => setDeleteRoom(r)}>
                        <Trash2 className="mr-2 size-4" /> Delete Room
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
                <CardContent className="p-4">
                  <div className="mb-2 flex items-center justify-between text-xs">
                    <span className="text-muted-foreground">{r.beds.length} bed{r.beds.length !== 1 ? 's' : ''}</span>
                    <span className="font-medium">{occCount} occupied</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {r.beds.map((b) => {
                      const adm = b.admissions?.[0]
                      const patient = adm?.patient
                      return (
                        <button
                          key={b.id}
                          onClick={() => openBed(b)}
                          className={cn(
                            'group relative flex min-h-[88px] flex-col items-start gap-1 rounded-lg border p-2.5 text-left transition-all hover:shadow-sm',
                            BED_TILE_CLASS[b.status] || BED_TILE_CLASS.Available
                          )}
                        >
                          <div className="flex w-full items-center justify-between">
                            <span className="text-xs font-semibold">{b.bedNo}</span>
                            <BedDouble className="size-3.5 opacity-70" />
                          </div>
                          {b.status === 'Occupied' && patient ? (
                            <div className="mt-auto w-full">
                              <p className="truncate text-xs font-medium">{patient.fullName}</p>
                              <p className="truncate text-[10px] opacity-80">{patient.patientNo}</p>
                            </div>
                          ) : (
                            <span className="mt-auto text-[10px] font-medium uppercase tracking-wide opacity-90">{b.status}</span>
                          )}
                        </button>
                      )
                    })}
                  </div>
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}

      {/* Add / Edit Room Dialog */}
      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit Room' : 'Add New Room'}</DialogTitle>
            <DialogDescription>
              {editing ? 'Update room details. Bed management is separate.' : 'Create a room and auto-generate beds.'}
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-2">
            <div className="space-y-1.5">
              <Label>Room Number *</Label>
              <Input value={form.roomNo} onChange={(e) => setForm((f) => ({ ...f, roomNo: e.target.value }))} placeholder="e.g. 101" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Room Type</Label>
                <Select value={form.roomType} onValueChange={(v) => setForm((f) => ({ ...f, roomType: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{ROOM_TYPES.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Floor</Label>
                <Select value={form.floor} onValueChange={(v) => setForm((f) => ({ ...f, floor: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{FLOORS.map((fl) => <SelectItem key={fl} value={fl}>{fl}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Daily Charge (PKR)</Label>
              <Input type="number" min="0" value={form.dailyCharge} onChange={(e) => setForm((f) => ({ ...f, dailyCharge: e.target.value }))} />
            </div>
            {!editing && (
              <div className="space-y-1.5">
                <Label>Number of Beds</Label>
                <Input type="number" min="1" max="20" value={form.bedCount} onChange={(e) => setForm((f) => ({ ...f, bedCount: e.target.value }))} />
                <p className="text-xs text-muted-foreground">Auto-generated bed numbers will be assigned.</p>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setFormOpen(false)}>Cancel</Button>
            <Button onClick={submitRoom} disabled={createRoomMut.isPending || updateRoomMut.isPending}>
              {editing ? 'Save Changes' : 'Create Room'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Bed Status Dialog */}
      <Dialog open={!!selectedBed} onOpenChange={(v) => !v && setSelectedBed(null)}>
        <DialogContent className="max-w-md">
          {selectedBed && (() => {
            const adm = selectedBed.admissions?.[0]
            const patient = adm?.patient
            const doctor = adm?.doctor as { name: string } | undefined
            return (
              <>
                <DialogHeader>
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <DialogTitle className="flex items-center gap-2">
                        <BedDouble className="size-5" /> Bed {selectedBed.bedNo}
                      </DialogTitle>
                      <DialogDescription>
                        Room {selectedBed.room?.roomNo} · {selectedBed.room?.roomType} · {selectedBed.room?.floor} floor
                      </DialogDescription>
                    </div>
                    <Badge className={cn('border', BED_TILE_CLASS[selectedBed.status])}>{selectedBed.status}</Badge>
                  </div>
                </DialogHeader>

                <div className="space-y-4 py-2">
                  <div className="grid grid-cols-2 gap-3 text-sm">
                    <div className="rounded-lg border bg-muted/30 p-3">
                      <p className="text-xs text-muted-foreground">Daily Charge</p>
                      <p className="font-semibold">{fmtCurrency(selectedBed.room?.dailyCharge ?? 0)}</p>
                    </div>
                    <div className="rounded-lg border bg-muted/30 p-3">
                      <p className="text-xs text-muted-foreground">Bed ID</p>
                      <p className="font-mono text-xs">{selectedBed.id.slice(-8)}</p>
                    </div>
                  </div>

                  {selectedBed.status === 'Occupied' && patient ? (
                    <SectionCard title="Current Occupant">
                      <div className="flex items-center gap-3">
                        <ColorAvatar name={patient.fullName} color="#e11d48" size="md" />
                        <div className="min-w-0 flex-1">
                          <p className="font-medium">{patient.fullName}</p>
                          <p className="text-xs text-muted-foreground">{patient.patientNo}</p>
                        </div>
                      </div>
                      <dl className="mt-3 grid gap-x-6 gap-y-1 sm:grid-cols-2">
                        <InfoRow label="Patient ID" value={patient.patientNo} />
                        <InfoRow label="Attending Doctor" value={doctor?.name || '—'} />
                      </dl>
                      <p className="mt-3 rounded-md bg-amber-50 dark:bg-amber-950/30 p-2 text-xs text-amber-700 dark:text-amber-300">
                        Use the <strong>Admissions</strong> module to discharge or transfer this patient.
                      </p>
                    </SectionCard>
                  ) : (
                    <div className="space-y-1.5">
                      <Label>Change Bed Status</Label>
                      <Select value={bedStatus} onValueChange={setBedStatus}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {BED_STATUSES.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                  )}
                </div>

                <DialogFooter>
                  <Button variant="outline" onClick={() => setSelectedBed(null)}>Close</Button>
                  {selectedBed.status !== 'Occupied' && (
                    <Button onClick={submitBed} disabled={updateBedMut.isPending}>
                      Save Status
                    </Button>
                  )}
                </DialogFooter>
              </>
            )
          })()}
        </DialogContent>
      </Dialog>

      {/* Delete Room Confirm */}
      <ConfirmDialog
        open={!!deleteRoom}
        onOpenChange={(v) => !v && setDeleteRoom(null)}
        title={`Delete Room ${deleteRoom?.roomNo || ''}`}
        description="This will remove the room and all its beds. Cannot be undone if any bed is occupied. Discharge or transfer patients first."
        confirmLabel="Delete Room"
        onConfirm={() => deleteRoom && deleteRoomMut.mutate(deleteRoom.id)}
      />
    </div>
  )
}
