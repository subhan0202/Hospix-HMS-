import { NextResponse } from 'next/server'
import { db } from '@/lib/db'

export const runtime = 'nodejs'

function startOfDay(d = new Date()) { const x = new Date(d); x.setHours(0, 0, 0, 0); return x }
function endOfDay(d = new Date()) { const x = new Date(d); x.setHours(23, 59, 59, 999); return x }

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url)
  const q = searchParams.get('q') || ''
  const status = searchParams.get('status') || ''
  const doctorId = searchParams.get('doctorId') || ''
  const departmentId = searchParams.get('departmentId') || ''
  const date = searchParams.get('date') // YYYY-MM-DD

  const where: Record<string, unknown> = {}
  if (status) where.status = status
  if (doctorId) where.doctorId = doctorId
  if (departmentId) where.departmentId = departmentId
  if (date) {
    const d = new Date(date)
    where.date = { gte: startOfDay(d), lte: endOfDay(d) }
  }
  if (q) {
    where.OR = [
      { appointmentNo: { contains: q } },
      { reason: { contains: q } },
      { patient: { fullName: { contains: q } } },
      { patient: { patientNo: { contains: q } } },
    ]
  }

  const appointments = await db.appointment.findMany({
    where,
    include: {
      patient: { select: { id: true, patientNo: true, fullName: true, phone: true } },
      doctor: { select: { id: true, name: true, specialization: true } },
      department: { select: { id: true, name: true } },
    },
    orderBy: { date: 'desc' },
    take: 200,
  })
  return NextResponse.json(appointments)
}

export async function POST(req: Request) {
  try {
    const body = await req.json()
    if (!body.patientId) return NextResponse.json({ error: 'Patient is required.' }, { status: 400 })
    if (!body.doctorId) return NextResponse.json({ error: 'Doctor is required.' }, { status: 400 })
    if (!body.date) return NextResponse.json({ error: 'Appointment date is required.' }, { status: 400 })
    if (!body.time) return NextResponse.json({ error: 'Appointment time is required.' }, { status: 400 })

    const apptDate = new Date(body.date)
    if (isNaN(apptDate.getTime())) {
      return NextResponse.json({ error: 'Invalid appointment date.' }, { status: 400 })
    }

    // Prevent duplicate: same doctor + same date + same time (non-cancelled)
    const dup = await db.appointment.findFirst({
      where: { doctorId: body.doctorId, date: apptDate, time: body.time, status: { not: 'Cancelled' } },
    })
    if (dup) {
      return NextResponse.json({ error: 'This doctor already has an appointment at the selected date and time.' }, { status: 400 })
    }

    const doctor = await db.doctor.findUnique({ where: { id: body.doctorId } })
    if (!doctor) return NextResponse.json({ error: 'Selected doctor not found.' }, { status: 400 })

    const count = await db.appointment.count()
    const appointmentNo = 'AP-' + String(count + 1).padStart(4, '0')

    const appt = await db.appointment.create({
      data: {
        appointmentNo,
        patientId: body.patientId,
        doctorId: body.doctorId,
        departmentId: body.departmentId || doctor.departmentId || null,
        date: apptDate,
        time: body.time,
        reason: body.reason || '',
        notes: body.notes || '',
        status: body.status || 'Pending',
      },
      include: {
        patient: { select: { id: true, patientNo: true, fullName: true, phone: true } },
        doctor: { select: { id: true, name: true, specialization: true } },
        department: { select: { id: true, name: true } },
      },
    })
    return NextResponse.json(appt, { status: 201 })
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'Failed to create appointment.'
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
