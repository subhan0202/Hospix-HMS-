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
      { testNo: { contains: q } },
      { testName: { contains: q } },
      { patient: { fullName: { contains: q } } },
      { patient: { patientNo: { contains: q } } },
    ]
  }
  const tests = await db.labTest.findMany({
    where,
    include: {
      patient: { select: { id: true, patientNo: true, fullName: true } },
      doctor: { select: { id: true, name: true } },
    },
    orderBy: { date: 'desc' },
    take: 200,
  })
  return NextResponse.json(tests)
}

export async function POST(req: Request) {
  try {
    const body = await req.json()
    if (!body.testName) return NextResponse.json({ error: 'Test name is required.' }, { status: 400 })
    if (!body.patientId) return NextResponse.json({ error: 'Patient is required.' }, { status: 400 })
    const count = await db.labTest.count()
    const testNo = 'LAB-' + String(count + 1).padStart(4, '0')
    const test = await db.labTest.create({
      data: {
        testNo,
        testName: String(body.testName).trim(),
        patientId: body.patientId,
        doctorId: body.doctorId || null,
        date: body.date ? new Date(body.date) : new Date(),
        status: body.status || 'Pending',
        result: body.result || '',
        referenceRange: body.referenceRange || '',
        notes: body.notes || '',
        cost: Number(body.cost) || 0,
      },
      include: {
        patient: { select: { id: true, patientNo: true, fullName: true } },
        doctor: { select: { id: true, name: true } },
      },
    })
    return NextResponse.json(test, { status: 201 })
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'Failed to create lab test.'
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
