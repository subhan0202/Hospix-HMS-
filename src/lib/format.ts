// Formatting & helper utilities for CarePlus HMS

export function fmtCurrency(amount: number, currency = 'PKR'): string {
  const n = Number(amount) || 0
  return `${currency} ${n.toLocaleString('en-PK', { maximumFractionDigits: 0 })}`
}

export function fmtNumber(n: number): string {
  return (Number(n) || 0).toLocaleString('en-PK')
}

export function fmtDate(d: string | Date | null, opts?: { withTime?: boolean }): string {
  if (!d) return '—'
  const date = typeof d === 'string' ? new Date(d) : d
  if (isNaN(date.getTime())) return '—'
  const day = date.getDate().toString().padStart(2, '0')
  const month = date.toLocaleString('en-US', { month: 'short' })
  const year = date.getFullYear()
  if (opts?.withTime) {
    const h = date.getHours().toString().padStart(2, '0')
    const m = date.getMinutes().toString().padStart(2, '0')
    return `${day} ${month} ${year}, ${h}:${m}`
  }
  return `${day} ${month} ${year}`
}

export function fmtDateInput(d: string | Date | null): string {
  if (!d) return ''
  const date = typeof d === 'string' ? new Date(d) : d
  if (isNaN(date.getTime())) return ''
  const y = date.getFullYear()
  const m = (date.getMonth() + 1).toString().padStart(2, '0')
  const day = date.getDate().toString().padStart(2, '0')
  return `${y}-${m}-${day}`
}

export function calcAge(dob: string | Date | null): number | null {
  if (!dob) return null
  const d = typeof dob === 'string' ? new Date(dob) : dob
  if (isNaN(d.getTime())) return null
  const diff = Date.now() - d.getTime()
  return Math.floor(diff / (365.25 * 24 * 3600 * 1000))
}

export function initials(name: string): string {
  if (!name) return '?'
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return '?'
  if (parts.length === 1) return parts[0][0].toUpperCase()
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
}

export function daysUntil(d: string | Date | null): number | null {
  if (!d) return null
  const date = typeof d === 'string' ? new Date(d) : d
  if (isNaN(date.getTime())) return null
  const diff = date.getTime() - Date.now()
  return Math.ceil(diff / (24 * 3600 * 1000))
}

export function medicineExpiryStatus(expiryDate: string | null): 'expired' | 'soon' | 'ok' {
  const d = daysUntil(expiryDate)
  if (d === null) return 'ok'
  if (d < 0) return 'expired'
  if (d <= 90) return 'soon'
  return 'ok'
}

export function medicineStockStatus(qty: number, min: number): 'out' | 'low' | 'ok' {
  if (qty <= 0) return 'out'
  if (qty <= min) return 'low'
  return 'ok'
}

// Status badge color mapping
export function statusVariant(status: string): 'default' | 'secondary' | 'destructive' | 'outline' | 'success' | 'warning' | 'info' {
  const s = status.toLowerCase()
  if (['completed', 'paid', 'active', 'available', 'discharged', 'success'].some(x => s.includes(x))) return 'success'
  if (['pending', 'partially', 'in progress', 'reserved', 'on leave', 'warning'].some(x => s.includes(x))) return 'warning'
  if (['cancelled', 'inactive', 'maintenance', 'expired', 'out'].some(x => s.includes(x))) return 'destructive'
  if (['confirmed', 'admitted', 'occupied'].some(x => s.includes(x))) return 'info'
  return 'secondary'
}

export function toCsv(rows: Record<string, unknown>[]): string {
  if (!rows.length) return ''
  const headers = Object.keys(rows[0])
  const escape = (v: unknown) => {
    const s = v === null || v === undefined ? '' : String(v)
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }
  const lines = [headers.join(','), ...rows.map(r => headers.map(h => escape(r[h])).join(','))]
  return lines.join('\n')
}
