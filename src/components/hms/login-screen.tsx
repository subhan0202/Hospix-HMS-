'use client'

import { useState } from 'react'
import { useAuth } from '@/store/app-store'
import { apiFetch } from '@/lib/api'
import type { Role, SessionUser } from '@/lib/types'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent } from '@/components/ui/card'
import { Activity, Eye, EyeOff, HeartPulse, Loader2, Lock, Mail, ShieldCheck, Stethoscope } from 'lucide-react'
import { toast } from 'sonner'

const DEMO_ACCOUNTS: { email: string; name: string; role: Role; desc: string }[] = [
  { email: 'admin@careplus.pk', name: 'Dr. Imran Qureshi', role: 'ADMIN', desc: 'Full access to all modules' },
  { email: 'doctor@careplus.pk', name: 'Dr. Ayesha Khan', role: 'DOCTOR', desc: 'Patients, appointments, labs' },
  { email: 'reception@careplus.pk', name: 'Sana Malik', role: 'RECEPTIONIST', desc: 'Patients, appointments, billing' },
  { email: 'pharmacy@careplus.pk', name: 'Bilal Ahmed', role: 'PHARMACIST', desc: 'Pharmacy & stock only' },
  { email: 'lab@careplus.pk', name: 'Usman Tariq', role: 'LAB_TECHNICIAN', desc: 'Laboratory tests & results' },
  { email: 'accounts@careplus.pk', name: 'Hina Raza', role: 'ACCOUNTANT', desc: 'Billing & financial reports' },
]

export function LoginScreen() {
  const setUser = useAuth((s) => s.setUser)
  const [email, setEmail] = useState('admin@careplus.pk')
  const [password, setPassword] = useState('password123')
  const [showPwd, setShowPwd] = useState(false)
  const [loading, setLoading] = useState(false)

  const handleLogin = async (e?: React.FormEvent) => {
    e?.preventDefault()
    if (!email || !password) {
      toast.error('Please enter email and password.')
      return
    }
    setLoading(true)
    try {
      const user = await apiFetch<SessionUser>('/api/auth/login', { method: 'POST', json: { email, password } })
      setUser(user)
      toast.success(`Welcome back, ${user.name}`)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Login failed.')
    } finally {
      setLoading(false)
    }
  }

  const quickLogin = (accEmail: string) => {
    setEmail(accEmail)
    setPassword('password123')
    setTimeout(() => handleLogin(), 50)
  }

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      {/* Brand panel */}
      <div className="relative hidden flex-col justify-between overflow-hidden bg-gradient-to-br from-teal-600 via-teal-700 to-cyan-800 p-10 text-white lg:flex">
        <div className="absolute inset-0 opacity-10">
          <div className="absolute -right-20 -top-20 size-96 rounded-full bg-white/20 blur-3xl" />
          <div className="absolute -bottom-32 -left-20 size-96 rounded-full bg-cyan-300/20 blur-3xl" />
        </div>
        <div className="relative">
          <div className="flex items-center gap-3">
            <div className="flex size-12 items-center justify-center rounded-2xl bg-white/15 backdrop-blur">
              <HeartPulse className="size-7" />
            </div>
            <div>
              <p className="text-lg font-bold tracking-tight">CarePlus</p>
              <p className="text-xs text-teal-100">Medical Center</p>
            </div>
          </div>
        </div>

        <div className="relative space-y-6">
          <h1 className="text-3xl font-bold leading-tight">
            Integrated Hospital<br />Management System
          </h1>
          <p className="max-w-md text-teal-100">
            A complete platform to manage patients, doctors, appointments, pharmacy, laboratory, billing and more — built for modern healthcare operations.
          </p>
          <div className="grid grid-cols-2 gap-4 pt-4">
            {[
              { icon: Stethoscope, label: 'Patient & Doctor Records' },
              { icon: Activity, label: 'Appointments & Admissions' },
              { icon: HeartPulse, label: 'Pharmacy & Laboratory' },
              { icon: ShieldCheck, label: 'Role-Based Access' },
            ].map((f) => (
              <div key={f.label} className="flex items-center gap-2.5 text-sm">
                <f.icon className="size-4 shrink-0 text-teal-200" />
                <span className="text-teal-50">{f.label}</span>
              </div>
            ))}
          </div>
        </div>

        <p className="relative text-xs text-teal-200">© {new Date().getFullYear()} CarePlus Medical Center · v1.0.0</p>
      </div>

      {/* Form panel */}
      <div className="flex items-center justify-center bg-background p-6 sm:p-10">
        <div className="w-full max-w-md space-y-6">
          <div className="space-y-2 text-center lg:hidden">
            <div className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-primary text-primary-foreground">
              <HeartPulse className="size-7" />
            </div>
            <h1 className="text-xl font-bold">CarePlus Medical Center</h1>
            <p className="text-sm text-muted-foreground">Hospital Management System</p>
          </div>

          <div className="space-y-1.5">
            <h2 className="text-2xl font-semibold tracking-tight">Sign in</h2>
            <p className="text-sm text-muted-foreground">Enter your credentials to access the dashboard.</p>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@careplus.pk" className="pl-9" autoComplete="email" />
              </div>
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="password">Password</Label>
                <span className="text-xs text-muted-foreground">Demo: password123</span>
              </div>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input id="password" type={showPwd ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)} className="pl-9 pr-9" autoComplete="current-password" />
                <button type="button" onClick={() => setShowPwd((v) => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
                  {showPwd ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              </div>
            </div>
            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? <><Loader2 className="size-4 animate-spin" /> Signing in…</> : 'Sign in to dashboard'}
            </Button>
          </form>

          <div className="space-y-2">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Quick demo login</p>
            <div className="grid gap-2">
              {DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.email}
                  onClick={() => quickLogin(acc.email)}
                  disabled={loading}
                  className="flex items-center justify-between rounded-lg border bg-card px-3 py-2 text-left transition-colors hover:border-primary/40 hover:bg-accent/50 disabled:opacity-50"
                >
                  <div>
                    <p className="text-sm font-medium">{acc.name}</p>
                    <p className="text-xs text-muted-foreground">{acc.desc}</p>
                  </div>
                  <span className="shrink-0 rounded-md bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">{acc.role}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
