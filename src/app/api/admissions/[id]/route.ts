import { NextResponse } from 'next/server'
import { db } from '@/lib/db'

export const runtime = 'nodejs'

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const adm = await db.admission.findUnique({
    where: { id },
    include: {
      patient: { select: { id: true, patientNo: true, fullName: true, phone: true, gender: true, bloodGroup: true, dob: true } },
      doctor: { select: { id: true, name: true, specialization: true } },
      department: { select: { id: true, name: true } },
      bed: { include: { room: { select: { id: true, roomNo: true, roomType: true, floor: true, dailyCharge: true } } } },
    },
  })
  if (!adm) return NextResponse.json({ error: 'Admission not found.' }, { status: 404 })
  return NextResponse.json(adm)
}

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  try {
    const body = await req.json()
    const current = await db.admission.findUnique({ where: { id } })
    if (!current) return NextResponse.json({ error: 'Admission not found.' }, { status: 404 })

    const data: Record<string, unknown> = {}
    if (body.status) data.status = body.status
    if (body.diagnosis !== undefined) data.diagnosis = body.diagnosis
    if (body.notes !== undefined) data.notes = body.notes
    if (body.expectedDischarge !== undefined) data.expectedDischarge = body.expectedDischarge ? new Date(body.expectedDischarge) : null
    if (body.doctorId) data.doctorId = body.doctorId
    if (body.departmentId !== undefined) data.departmentId = body.departmentId || null

    // Handle discharge
    if (body.status === 'Discharged' && current.status !== 'Discharged') {
      data.actualDischarge = new Date()
      // Free up the bed
      await db.bed.update({ where: { id: current.bedId }, data: { status: 'Available' } })
      await db.patient.update({ where: { id: current.patientId }, data: { status: 'Discharged' } })
    }
    // Handle transfer (move to a new bed)
    if (body.status === 'Transferred') {
      if (!body.newBedId) return NextResponse.json({ error: 'New bed is required for transfer.' }, { status: 400 })

      const newBed = await db.bed.findUnique({ where: { id: body.newBedId } })
      if (!newBed) return NextResponse.json({ error: 'New bed not found.' }, { status: 400 })
      if (newBed.status === 'Occupied') return NextResponse.json({ error: 'New bed is already occupied.' }, { status: 400 })
      if (body.newBedId === current.bedId) return NextResponse.json({ error: 'New bed must be different from the current bed.' }, { status: 400 })
      await db.bed.update({ where: { id: current.bedId }, data: { status: 'Available' } })
      await db.bed.update({ where: { id: body.newBedId }, data: { status: 'Occupied' } })

      const patient = await db.patient.findUnique({ where: { id: current.patientId } })
      if (patient && patient.status !== 'Discharged' && patient.status !== 'Inactive') {
        await db.patient.update({ where: { id: current.patientId }, data: { status: 'Admitted' } })
      }

      data.bedId = body.newBedId
    }

    const admission = await db.admission.update({
      where: { id },
      data,
      include: {
        patient: { select: { id: true, patientNo: true, fullName: true, phone: true } },
        doctor: { select: { id: true, name: true } },
        department: { select: { id: true, name: true } },
        bed: { include: { room: { select: { id: true, roomNo: true, roomType: true } } } },
      },
    })
    return NextResponse.json(admission)
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'Failed to update admission.'
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  try {
    const adm = await db.admission.findUnique({ where: { id } })
    if (!adm) return NextResponse.json({ error: 'Admission not found.' }, { status: 404 })

    const hasOtherActiveAdmissionForPatient = await db.admission.count({
      where: {
        patientId: adm.patientId,
        id: { not: id },
        status: { in: ['Admitted', 'Transferred'] },
      },
    })

    const hasOtherActiveAdmissionForBed = await db.admission.count({
      where: {
        bedId: adm.bedId,
        id: { not: id },
        status: { in: ['Admitted', 'Transferred'] },
      },
    })

    const patient = await db.patient.findUnique({ where: { id: adm.patientId } })

    if (adm.bedId && (adm.status === 'Admitted' || adm.status === 'Transferred') && !hasOtherActiveAdmissionForBed) {
      await db.bed.update({ where: { id: adm.bedId }, data: { status: 'Available' } })
    }

    if (patient && patient.status === 'Admitted' && hasOtherActiveAdmissionForPatient === 0) {
      await db.patient.update({ where: { id: adm.patientId }, data: { status: 'Active' } })
    }

    await db.admission.delete({ where: { id } })
    return NextResponse.json({ success: true })
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'Failed to delete admission.'
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
