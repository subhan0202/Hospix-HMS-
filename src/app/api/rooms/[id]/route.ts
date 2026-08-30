import { NextResponse } from 'next/server'
import { db } from '@/lib/db'

export const runtime = 'nodejs'

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const room = await db.room.findUnique({
    where: { id },
    include: {
      beds: {
        include: {
          admissions: { where: { status: 'Admitted' }, include: { patient: { select: { id: true, fullName: true, patientNo: true } }, doctor: { select: { name: true } } }, take: 1 },
        },
      },
    },
  })
  if (!room) return NextResponse.json({ error: 'Room not found.' }, { status: 404 })
  return NextResponse.json(room)
}

export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  try {
    const body = await req.json()
    if (!body.roomNo) return NextResponse.json({ error: 'Room number is required.' }, { status: 400 })
    const existing = await db.room.findFirst({ where: { roomNo: body.roomNo, NOT: { id } } })
    if (existing) return NextResponse.json({ error: 'Room number already exists.' }, { status: 400 })
    const room = await db.room.update({
      where: { id },
      data: {
        roomNo: String(body.roomNo).trim(),
        roomType: body.roomType || 'General Ward',
        floor: body.floor || 'Ground',
        dailyCharge: Number(body.dailyCharge) || 0,
      },
      include: { beds: true },
    })
    return NextResponse.json(room)
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'Failed to update room.'
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  try {
    const beds = await db.bed.findMany({ where: { roomId: id }, select: { id: true, status: true } })
    const occupied = beds.some((b) => b.status === 'Occupied')
    if (occupied) return NextResponse.json({ error: 'Cannot delete room with occupied beds.' }, { status: 400 })
    await db.bed.deleteMany({ where: { roomId: id } })
    await db.room.delete({ where: { id } })
    return NextResponse.json({ success: true })
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'Failed to delete room.'
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
