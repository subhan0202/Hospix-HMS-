import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getSettings, settingDefault } from '@/lib/settings'

export const runtime = 'nodejs'

export async function GET() {
  const settings = await getSettings()
  const keys = ['hospitalName', 'address', 'phone', 'email', 'workingHours', 'currency', 'taxRate', 'logoText']
  const out: Record<string, string> = {}
  for (const k of keys) out[k] = settings[k] ?? settingDefault(k)
  return NextResponse.json(out)
}

export async function PUT(req: Request) {
  try {
    const body = await req.json()
    const keys = ['hospitalName', 'address', 'phone', 'email', 'workingHours', 'currency', 'taxRate', 'logoText']
    for (const k of keys) {
      if (body[k] !== undefined) {
        const value = String(body[k])
        const existing = await db.setting.findUnique({ where: { key: k } })
        if (existing) {
          await db.setting.update({ where: { key: k }, data: { value } })
        } else {
          await db.setting.create({ data: { key: k, value } })
        }
      }
    }
    const settings = await getSettings()
    const out: Record<string, string> = {}
    for (const k of keys) out[k] = settings[k] ?? settingDefault(k)
    return NextResponse.json(out)
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'Failed to update settings.'
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
