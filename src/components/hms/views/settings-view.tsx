'use client'

import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { apiFetch } from '@/lib/api'
import { useAuth, ROLE_BADGE_COLOR } from '@/store/app-store'
import { ROLE_LABELS, type Role } from '@/lib/types'
import { PageHeader } from '@/components/hms/page-header'
import { StatCard } from '@/components/hms/stat-card'
import { ColorAvatar, InfoRow, SectionCard } from '@/components/hms/ui-bits'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { Building2, Save, UserCog, Mail, Phone, MapPin, Clock, Receipt, Palette, KeyRound } from 'lucide-react'
import { toast } from 'sonner'

interface HospitalSettings {
  hospitalName: string
  address: string
  phone: string
  email: string
  workingHours: string
  currency: string
  taxRate: string
  logoText: string
}

const DEFAULTS: HospitalSettings = {
  hospitalName: 'CarePlus Medical Center',
  address: '',
  phone: '',
  email: '',
  workingHours: 'Mon–Sat, 9:00 AM – 6:00 PM',
  currency: 'PKR',
  taxRate: '0',
  logoText: 'CP',
}

const CURRENCIES = ['PKR', 'USD', 'EUR', 'GBP'] as const

export function SettingsView() {
  return (
    <div className="space-y-5">
      <PageHeader
        title="Settings"
        description="Manage hospital profile, branding, and your account preferences."
        breadcrumb={[{ label: 'Home' }, { label: 'Settings' }]}
      />

      <Tabs defaultValue="hospital" className="space-y-5">
        <TabsList className="grid w-full max-w-md grid-cols-2">
          <TabsTrigger value="hospital"><Building2 className="mr-1.5 size-4" /> Hospital Profile</TabsTrigger>
          <TabsTrigger value="account"><UserCog className="mr-1.5 size-4" /> User Account</TabsTrigger>
        </TabsList>

        <TabsContent value="hospital" className="space-y-5">
          <HospitalProfileTab />
        </TabsContent>

        <TabsContent value="account" className="space-y-5">
          <UserAccountTab />
        </TabsContent>
      </Tabs>
    </div>
  )
}

function HospitalProfileTab() {
  const { data, isLoading } = useQuery({
    queryKey: ['settings'],
    queryFn: () => apiFetch<HospitalSettings>('/api/settings'),
  })

  if (isLoading) {
    return (
      <div className="grid gap-4 lg:grid-cols-3">
        <Skeleton className="h-96 lg:col-span-2" />
        <Skeleton className="h-96" />
      </div>
    )
  }

  return <HospitalForm initial={data ? { ...DEFAULTS, ...data } : DEFAULTS} />
}

function HospitalForm({ initial }: { initial: HospitalSettings }) {
  const qc = useQueryClient()
  const [form, setForm] = useState<HospitalSettings>(initial)
  const saveMut = useMutation({
    mutationFn: (payload: HospitalSettings) => apiFetch<HospitalSettings>('/api/settings', { method: 'PUT', json: payload }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['settings'] })
      qc.invalidateQueries({ queryKey: ['dashboard'] })
      toast.success('Hospital settings saved successfully.')
    },
    onError: (e: Error) => toast.error(e.message),
  })

  const submit = () => {
    if (!form.hospitalName.trim()) {
      toast.error('Hospital name is required.')
      return
    }
    if (form.logoText && form.logoText.length > 4) {
      toast.error('Logo text must be 4 characters or fewer.')
      return
    }
    if (form.taxRate !== '' && Number(form.taxRate) < 0) {
      toast.error('Tax rate cannot be negative.')
      return
    }
    saveMut.mutate(form)
  }

  return (
    <div className="grid gap-5 lg:grid-cols-3">
      <SectionCard
        title="Hospital Information"
        description="Update the details that appear across CarePlus."
        className="lg:col-span-2"
        actions={<Building2 className="size-4 text-muted-foreground" />}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5 sm:col-span-2">
            <Label>Hospital Name *</Label>
            <Input value={form.hospitalName} onChange={(e) => setForm((f) => ({ ...f, hospitalName: e.target.value }))} placeholder="CarePlus Medical Center" />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label>Address</Label>
            <Textarea rows={2} value={form.address} onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))} placeholder="123 Main Boulevard, Lahore" />
          </div>
          <div className="space-y-1.5">
            <Label>Phone</Label>
            <Input value={form.phone} onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))} placeholder="+92 42 1234567" />
          </div>
          <div className="space-y-1.5">
            <Label>Email</Label>
            <Input type="email" value={form.email} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} placeholder="info@careplus.pk" />
          </div>
          <div className="space-y-1.5">
            <Label>Working Hours</Label>
            <Input value={form.workingHours} onChange={(e) => setForm((f) => ({ ...f, workingHours: e.target.value }))} placeholder="Mon–Sat, 9:00 AM – 6:00 PM" />
          </div>
          <div className="space-y-1.5">
            <Label>Currency</Label>
            <Select value={form.currency} onValueChange={(v) => setForm((f) => ({ ...f, currency: v }))}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>{CURRENCIES.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Tax Rate (%)</Label>
            <Input type="number" min="0" step="0.1" value={form.taxRate} onChange={(e) => setForm((f) => ({ ...f, taxRate: e.target.value }))} placeholder="0" />
          </div>
          <div className="space-y-1.5">
            <Label>Logo Text (2–3 chars)</Label>
            <Input maxLength={4} value={form.logoText} onChange={(e) => setForm((f) => ({ ...f, logoText: e.target.value.toUpperCase() }))} placeholder="CP" className="uppercase" />
          </div>
        </div>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="outline" onClick={() => data && setForm({ ...DEFAULTS, ...data })}>Reset</Button>
          <Button onClick={submit} disabled={saveMut.isPending}>
            <Save className="mr-1.5 size-4" /> {saveMut.isPending ? 'Saving…' : 'Save Changes'}
          </Button>
        </div>
      </SectionCard>

      <div className="space-y-5">
        {/* Live preview */}
        <SectionCard title="Live Preview" description="How your hospital header appears" actions={<Palette className="size-4 text-muted-foreground" />}>
          <div className="rounded-lg border bg-gradient-to-br from-teal-500/8 to-teal-500/2 p-5">
            <div className="flex items-center gap-3">
              <div className="flex size-12 items-center justify-center rounded-xl bg-primary font-bold text-primary-foreground text-lg tracking-tight">
                {form.logoText || 'CP'}
              </div>
              <div className="min-w-0">
                <p className="truncate text-base font-semibold">{form.hospitalName || 'CarePlus Medical Center'}</p>
                <p className="text-xs text-muted-foreground">Hospital Management System</p>
              </div>
            </div>
          </div>
          <dl className="mt-4 space-y-1">
            <InfoRow label="Phone" value={form.phone || '—'} />
            <InfoRow label="Email" value={form.email || '—'} />
            <InfoRow label="Address" value={form.address || '—'} />
            <InfoRow label="Working Hours" value={form.workingHours || '—'} />
            <InfoRow label="Currency" value={<Badge variant="outline">{form.currency}</Badge>} />
            <InfoRow label="Tax Rate" value={form.taxRate ? `${form.taxRate}%` : '—'} />
          </dl>
        </SectionCard>
      </div>
    </div>
  )
}

function UserAccountTab() {
  const { user } = useAuth()

  if (!user) {
    return (
      <SectionCard title="Account">
        <p className="text-sm text-muted-foreground">No user session found. Please log in again.</p>
      </SectionCard>
    )
  }

  const roleLabel = ROLE_LABELS[user.role as Role] ?? user.role
  const roleBadge = ROLE_BADGE_COLOR[user.role as Role] ?? 'bg-secondary text-secondary-foreground'

  return (
    <div className="grid gap-5 lg:grid-cols-3">
      {/* Profile header */}
      <SectionCard title="My Profile" className="lg:col-span-2">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
          <ColorAvatar name={user.name} color={user.avatarColor} size="lg" />
          <div className="flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-xl font-bold">{user.name}</h2>
              <Badge className={roleBadge}>{roleLabel}</Badge>
            </div>
            <p className="text-sm text-muted-foreground">{user.email}</p>
          </div>
        </div>

        <dl className="mt-5 grid gap-x-6 gap-y-1 sm:grid-cols-2">
          <InfoRow label="User ID" value={<span className="font-mono text-xs">{user.id}</span>} />
          <InfoRow label="Email" value={user.email} />
          <InfoRow label="Full Name" value={user.name} />
          <InfoRow label="Role" value={<Badge className={roleBadge}>{roleLabel}</Badge>} />
        </dl>

        <div className="mt-5 grid gap-3 sm:grid-cols-3">
          <StatCard title="Role" value={roleLabel} icon={UserCog} tone="teal" />
          <StatCard title="Access Level" value={user.role === 'ADMIN' ? 'Full' : 'Scoped'} icon={KeyRound} tone="violet" />
          <StatCard title="Status" value="Active" icon={UserCog} tone="emerald" />
        </div>
      </SectionCard>

      {/* Quick info */}
      <SectionCard title="Account Summary" description="Your access & permissions">
        <ul className="space-y-3 text-sm">
          <li className="flex items-start gap-2.5">
            <Mail className="mt-0.5 size-4 text-muted-foreground" />
            <div>
              <p className="font-medium">{user.email}</p>
              <p className="text-xs text-muted-foreground">Primary email address</p>
            </div>
          </li>
          <li className="flex items-start gap-2.5">
            <UserCog className="mt-0.5 size-4 text-muted-foreground" />
            <div>
              <p className="font-medium">{roleLabel}</p>
              <p className="text-xs text-muted-foreground">{user.role === 'ADMIN' ? 'Full system access' : 'Module-scoped access'}</p>
            </div>
          </li>
          <li className="flex items-start gap-2.5">
            <Palette className="mt-0.5 size-4 text-muted-foreground" />
            <div>
              <p className="font-medium capitalize">Personalized avatar</p>
              <p className="text-xs text-muted-foreground">Color shown across CarePlus</p>
            </div>
          </li>
        </ul>
      </SectionCard>

      {/* Change Password (placeholder) */}
      <SectionCard
        title="Change Password"
        description="Demo mode — password changes are not available"
        className="lg:col-span-3"
        actions={<KeyRound className="size-4 text-muted-foreground" />}
      >
        <form
          className="grid gap-4 sm:grid-cols-3"
          onSubmit={(e) => {
            e.preventDefault()
            toast.info('Password change is not available in demo mode.')
          }}
        >
          <div className="space-y-1.5">
            <Label htmlFor="cur">Current Password</Label>
            <Input id="cur" type="password" placeholder="••••••••" autoComplete="current-password" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="new">New Password</Label>
            <Input id="new" type="password" placeholder="••••••••" autoComplete="new-password" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="conf">Confirm Password</Label>
            <Input id="conf" type="password" placeholder="••••••••" autoComplete="new-password" />
          </div>
          <div className="sm:col-span-3 flex justify-end">
            <Button type="submit" variant="outline"><Save className="mr-1.5 size-4" /> Update Password</Button>
          </div>
        </form>
      </SectionCard>
    </div>
  )
}
