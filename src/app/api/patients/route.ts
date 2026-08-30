import { NextResponse } from 'next/server'
import { db } from '@/lib/db'

export const runtime = 'nodejs'

function calcAge(dob: Date | null): number | null {
  if (!dob) return null
  const diff = Date.now() - dob.getTime()
  return Math.floor(diff / (365.25 * 24 * 3600 * 1000))
}

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url)
  const q = searchParams.get('q') || ''
  const status = searchParams.get('status') || ''
  const gender = searchParams.get('gender') || ''
  const departmentId = searchParams.get('departmentId') || ''

  const where: Record<string, unknown> = {}
  if (q) {
    where.OR = [
      { fullName: { contains: q } },
      { patientNo: { contains: q } },
      { phone: { contains: q } },
      { cnic: { contains: q } },
    ]
  }
  if (status) where.status = status
  if (gender) where.gender = gender
  if (departmentId) where.departmentId = departmentId

  const patients = await db.patient.findMany({
    where,
    include: {
      department: { select: { id: true, name: true } },
      _count: { select: { appointments: true, admissions: true, invoices: true, labTests: true } },
    },
    orderBy: { createdAt: 'desc' },
  })

  const result = patients.map((p) => ({
    ...p,
    age: calcAge(p.dob),
  }))

  return NextResponse.json(result)
}

export async function POST(req: Request) {
  try {
    const body = await req.json()
    // Auto-generate patient number
    const count = await db.patient.count()
    const patientNo = 'PT-' + String(count + 1).padStart(4, '0')

    // Validation
    if (!body.fullName || String(body.fullName).trim().length < 3) {
      return NextResponse.json({ error: 'Full name must be at least 3 characters.' }, { status: 400 })
    }
    if (body.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.email)) {
      return NextResponse.json({ error: 'Invalid email format.' }, { status: 400 })
    }
    if (body.cnic) {
      const existing = await db.patient.findFirst({ where: { cnic: body.cnic } })
      if (existing) return NextResponse.json({ error: 'A patient with this CNIC already exists.' }, { status: 400 })
    }

    const patient = await db.patient.create({
      data: {
        patientNo,
        fullName: String(body.fullName).trim(),
        guardianName: body.guardianName || '',
        dob: body.dob ? new Date(body.dob) : null,
        gender: body.gender || 'Male',
        bloodGroup: body.bloodGroup || 'Unknown',
        phone: body.phone || '',
        email: body.email || '',
        address: body.address || '',
        emergencyContact: body.emergencyContact || '',
        medicalHistory: body.medicalHistory || '',
        allergies: body.allergies || '',
        cnic: body.cnic || '',
        status: body.status || 'Active',
        departmentId: body.departmentId || null,
      },
      include: { department: { select: { id: true, name: true } } },
    })
    return NextResponse.json({ ...patient, age: calcAge(patient.dob) }, { status: 201 })
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'Failed to create patient.'
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
