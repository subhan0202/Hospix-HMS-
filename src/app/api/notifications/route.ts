import { NextResponse } from 'next/server'
import { db } from '@/lib/db'

export const runtime = 'nodejs'

export async function GET() {
  const notifs = await db.notification.findMany({ orderBy: { createdAt: 'desc' }, take: 30 })
  return NextResponse.json(notifs)
}

export async function PATCH(req: Request) {
  try {
    const body = await req.json()
    if (body.markAllRead) {
      await db.notification.updateMany({ where: { read: false }, data: { read: true } })
      return NextResponse.json({ success: true })
    }
    const { id } = body
    if (!id) return NextResponse.json({ error: 'Notification id required.' }, { status: 400 })
    const n = await db.notification.update({ where: { id }, data: { read: true } })
    return NextResponse.json(n)
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'Failed to update notification.'
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
