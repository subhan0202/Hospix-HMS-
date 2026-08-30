import { NextResponse } from 'next/server'
import { db } from '@/lib/db'

export const runtime = 'nodejs'

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url)
  const q = searchParams.get('q') || ''
  const status = searchParams.get('status') || ''
  const where: Record<string, unknown> = {}
  if (status) where.status = status
  if (q) {
    where.OR = [
      { admissionNo: { contains: q } },
      { diagnosis: { contains: q } },
      { patient: { fullName: { contains: q } } },
      { patient: { patientNo: { contains: q } } },
    ]
  }
  const admissions = await db.admission.findMany({
    where,
    include: {
      patient: { select: { id: true, patientNo: true, fullName: true, phone: true } },
      doctor: { select: { id: true, name: true } },
      department: { select: { id: true, name: true } },
      bed: { include: { room: { select: { id: true, roomNo: true, roomType: true } } } },
    },
    orderBy: { admissionDate: 'desc' },
    take: 200,
  })
  return NextResponse.json(admissions)
}

export async function POST(req: Request) {
  try {
    const body = await req.json()
    if (!body.patientId) return NextResponse.json({ error: 'Patient is required.' }, { status: 400 })
    if (!body.doctorId) return NextResponse.json({ error: 'Doctor is required.' }, { status: 400 })
    if (!body.bedId) return NextResponse.json({ error: 'Bed is required.' }, { status: 400 })

    const bed = await db.bed.findUnique({ where: { id: body.bedId } })
    if (!bed) return NextResponse.json({ error: 'Selected bed not found.' }, { status: 400 })
    if (bed.status === 'Occupied') return NextResponse.json({ error: 'Selected bed is already occupied.' }, { status: 400 })
    if (bed.status === 'Maintenance') return NextResponse.json({ error: 'Selected bed is under maintenance.' }, { status: 400 })

    const count = await db.admission.count()
    const admissionNo = 'ADM-' + String(count + 1).padStart(4, '0')

    const doctor = await db.doctor.findUnique({ where: { id: body.doctorId } })

    const admission = await db.admission.create({
      data: {
        admissionNo,
        patientId: body.patientId,
        doctorId: body.doctorId,
        departmentId: body.departmentId || doctor?.departmentId || null,
        bedId: body.bedId,
        admissionDate: body.admissionDate ? new Date(body.admissionDate) : new Date(),
        expectedDischarge: body.expectedDischarge ? new Date(body.expectedDischarge) : null,
        diagnosis: body.diagnosis || '',
        notes: body.notes || '',
        status: 'Admitted',
      },
      include: {
        patient: { select: { id: true, patientNo: true, fullName: true, phone: true } },
        doctor: { select: { id: true, name: true } },
        department: { select: { id: true, name: true } },
        bed: { include: { room: { select: { id: true, roomNo: true, roomType: true } } } },
      },
    })
    // Mark bed occupied + patient status admitted
    await db.bed.update({ where: { id: body.bedId }, data: { status: 'Occupied' } })
    await db.patient.update({ where: { id: body.patientId }, data: { status: 'Admitted' } })

    return NextResponse.json(admission, { status: 201 })
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'Failed to create admission.'
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
