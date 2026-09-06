import { db } from '@/lib/db'

// Read all settings as a key->value map (cached per request).
export async function getSettings(): Promise<Record<string, string>> {
  const rows = await db.setting.findMany()
  const out: Record<string, string> = {}
  for (const r of rows) out[r.key] = r.value
  return out
}

export function settingDefault(key: string): string {
  const defaults: Record<string, string> = {
    hospitalName: 'Hospix',
    address: '',
    phone: '',
    email: '',
    workingHours: '',
    currency: 'PKR',
    taxRate: '0',
    logoText: 'HX',
  }
  return defaults[key] ?? ''
}
