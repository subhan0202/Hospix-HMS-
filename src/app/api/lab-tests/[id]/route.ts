import { NextResponse } from 'next/server'
import { db } from '@/lib/db'

export const runtime = 'nodejs'

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const test = await db.labTest.findUnique({
    where: { id },
    include: {
      patient: { select: { id: true, patientNo: true, fullName: true, phone: true, gender: true, bloodGroup: true, dob: true } },
      doctor: { select: { id: true, name: true, specialization: true } },
    },
  })
  if (!test) return NextResponse.json({ error: 'Lab test not found.' }, { status: 404 })
  return NextResponse.json(test)
}

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  try {
    const body = await req.json()
    const data: Record<string, unknown> = {}
    if (body.status) data.status = body.status
    if (body.result !== undefined) data.result = body.result
    if (body.referenceRange !== undefined) data.referenceRange = body.referenceRange
    if (body.notes !== undefined) data.notes = body.notes
    if (body.cost !== undefined) data.cost = Number(body.cost)
    if (body.testName !== undefined) data.testName = body.testName
    if (body.doctorId !== undefined) data.doctorId = body.doctorId || null
    const test = await db.labTest.update({
      where: { id },
      data,
      include: {
        patient: { select: { id: true, patientNo: true, fullName: true, phone: true } },
        doctor: { select: { id: true, name: true } },
      },
    })
    return NextResponse.json(test)
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'Failed to update lab test.'
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  try {
    await db.labTest.delete({ where: { id } })
    return NextResponse.json({ success: true })
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'Failed to delete lab test.'
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
