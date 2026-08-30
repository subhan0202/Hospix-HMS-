import { NextResponse } from 'next/server'
import { db } from '@/lib/db'

export const runtime = 'nodejs'

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  try {
    const body = await req.json()
    // Support status-only updates or full updates
    const data: Record<string, unknown> = {}
    if (body.status) data.status = body.status
    if (body.patientId) data.patientId = body.patientId
    if (body.doctorId) data.doctorId = body.doctorId
    if (body.departmentId !== undefined) data.departmentId = body.departmentId || null
    if (body.date) data.date = new Date(body.date)
    if (body.time) data.time = body.time
    if (body.reason !== undefined) data.reason = body.reason
    if (body.notes !== undefined) data.notes = body.notes

    const appt = await db.appointment.update({
      where: { id },
      data,
      include: {
        patient: { select: { id: true, patientNo: true, fullName: true, phone: true } },
        doctor: { select: { id: true, name: true, specialization: true } },
        department: { select: { id: true, name: true } },
      },
    })
    return NextResponse.json(appt)
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'Failed to update appointment.'
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  try {
    await db.appointment.delete({ where: { id } })
    return NextResponse.json({ success: true })
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'Failed to delete appointment.'
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
