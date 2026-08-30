import { NextResponse } from 'next/server'
import { db } from '@/lib/db'

export const runtime = 'nodejs'

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url)
  const roomType = searchParams.get('roomType') || ''
  const floor = searchParams.get('floor') || ''
  const where: Record<string, unknown> = {}
  if (roomType) where.roomType = roomType
  if (floor) where.floor = floor
  const rooms = await db.room.findMany({
    where,
    include: {
      beds: {
        include: {
          admissions: { where: { status: 'Admitted' }, include: { patient: { select: { id: true, fullName: true, patientNo: true } } }, take: 1 },
        },
      },
      _count: { select: { beds: true } },
    },
    orderBy: { roomNo: 'asc' },
  })
  return NextResponse.json(rooms)
}

export async function POST(req: Request) {
  try {
    const body = await req.json()
    if (!body.roomNo) return NextResponse.json({ error: 'Room number is required.' }, { status: 400 })
    const existing = await db.room.findUnique({ where: { roomNo: body.roomNo } })
    if (existing) return NextResponse.json({ error: 'Room number already exists.' }, { status: 400 })
    const bedCount = Number(body.bedCount) || 1
    const room = await db.room.create({
      data: {
        roomNo: String(body.roomNo).trim(),
        roomType: body.roomType || 'General Ward',
        floor: body.floor || 'Ground',
        dailyCharge: Number(body.dailyCharge) || 0,
      },
      include: { beds: true },
    })
    // Create beds
    const totalBeds = await db.bed.count()
    for (let i = 0; i < bedCount; i++) {
      await db.bed.create({
        data: {
          bedNo: 'B' + String(totalBeds + i + 1).padStart(3, '0'),
          roomId: room.id,
          status: 'Available',
        },
      })
    }
    const fresh = await db.room.findUnique({ where: { id: room.id }, include: { beds: true, _count: { select: { beds: true } } } })
    return NextResponse.json(fresh, { status: 201 })
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'Failed to create room.'
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
