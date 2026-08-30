import { NextResponse } from 'next/server'
import { db } from '@/lib/db'

export const runtime = 'nodejs'

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url)
  const status = searchParams.get('status') || ''
  const roomId = searchParams.get('roomId') || ''
  const where: Record<string, unknown> = {}
  if (status) where.status = status
  if (roomId) where.roomId = roomId
  const beds = await db.bed.findMany({
    where,
    include: {
      room: { select: { id: true, roomNo: true, roomType: true, floor: true, dailyCharge: true } },
      admissions: { where: { status: 'Admitted' }, include: { patient: { select: { id: true, fullName: true, patientNo: true } }, doctor: { select: { name: true } } }, take: 1 },
    },
    orderBy: { bedNo: 'asc' },
  })
  return NextResponse.json(beds)
}

export async function PATCH(req: Request) {
  try {
    const body = await req.json()
    const { id, status } = body
    if (!id || !status) return NextResponse.json({ error: 'Bed id and status required.' }, { status: 400 })
    const bed = await db.bed.update({ where: { id }, data: { status }, include: { room: true } })
    return NextResponse.json(bed)
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'Failed to update bed.'
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
