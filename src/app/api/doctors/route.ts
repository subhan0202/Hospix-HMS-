import { NextResponse } from 'next/server'
import { db } from '@/lib/db'

export const runtime = 'nodejs'

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url)
  const q = searchParams.get('q') || ''
  const specialization = searchParams.get('specialization') || ''
  const departmentId = searchParams.get('departmentId') || ''
  const status = searchParams.get('status') || ''

  const where: Record<string, unknown> = {}
  if (q) {
    where.OR = [
      { name: { contains: q } },
      { doctorNo: { contains: q } },
      { phone: { contains: q } },
      { specialization: { contains: q } },
    ]
  }
  if (specialization) where.specialization = specialization
  if (departmentId) where.departmentId = departmentId
  if (status) where.status = status

  const doctors = await db.doctor.findMany({
    where,
    include: {
      department: { select: { id: true, name: true } },
      _count: { select: { appointments: true } },
    },
    orderBy: { name: 'asc' },
  })
  return NextResponse.json(doctors)
}

export async function POST(req: Request) {
  try {
    const body = await req.json()
    if (!body.name || String(body.name).trim().length < 3) {
      return NextResponse.json({ error: 'Doctor name must be at least 3 characters.' }, { status: 400 })
    }
    if (body.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.email)) {
      return NextResponse.json({ error: 'Invalid email format.' }, { status: 400 })
    }
    if (body.consultationFee !== undefined && Number(body.consultationFee) < 0) {
      return NextResponse.json({ error: 'Consultation fee cannot be negative.' }, { status: 400 })
    }
    const count = await db.doctor.count()
    const doctorNo = 'DOC-' + String(count + 1).padStart(4, '0')
    const doctor = await db.doctor.create({
      data: {
        doctorNo,
        name: String(body.name).trim(),
        profileColor: body.profileColor || '#0ea5a4',
        specialization: body.specialization || 'General Medicine',
        departmentId: body.departmentId || null,
        qualification: body.qualification || 'MBBS',
        experienceYears: Number(body.experienceYears) || 0,
        phone: body.phone || '',
        email: body.email || '',
        address: body.address || '',
        consultationFee: Number(body.consultationFee) || 0,
        availableDays: body.availableDays || 'Mon,Tue,Wed,Thu,Fri',
        availableTime: body.availableTime || '09:00-17:00',
        status: body.status || 'Active',
      },
      include: { department: { select: { id: true, name: true } } },
    })
    return NextResponse.json(doctor, { status: 201 })
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'Failed to create doctor.'
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
