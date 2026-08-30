import { NextResponse } from 'next/server'
import { db } from '@/lib/db'

export const runtime = 'nodejs'

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const doctor = await db.doctor.findUnique({
    where: { id },
    include: {
      department: { select: { id: true, name: true } },
      appointments: {
        include: { patient: { select: { id: true, patientNo: true, fullName: true, phone: true } } },
        orderBy: { date: 'desc' },
        take: 50,
      },
      invoices: { orderBy: { date: 'desc' }, take: 50 },
    },
  })
  if (!doctor) return NextResponse.json({ error: 'Doctor not found.' }, { status: 404 })
  return NextResponse.json(doctor)
}

export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  try {
    const body = await req.json()
    if (!body.name || String(body.name).trim().length < 3) {
      return NextResponse.json({ error: 'Doctor name must be at least 3 characters.' }, { status: 400 })
    }
    if (body.consultationFee !== undefined && Number(body.consultationFee) < 0) {
      return NextResponse.json({ error: 'Consultation fee cannot be negative.' }, { status: 400 })
    }
    const doctor = await db.doctor.update({
      where: { id },
      data: {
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
    return NextResponse.json(doctor)
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'Failed to update doctor.'
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  try {
    const hasAppts = await db.appointment.count({ where: { doctorId: id } })
    const hasAdmissions = await db.admission.count({ where: { doctorId: id } })
    if (hasAppts || hasAdmissions) {
      return NextResponse.json({ error: `Cannot delete doctor with existing records (${hasAppts} appointments, ${hasAdmissions} admissions).` }, { status: 400 })
    }
    // Unset headOf if any
    await db.department.updateMany({ where: { headDoctorId: id }, data: { headDoctorId: null } })
    await db.doctor.delete({ where: { id } })
    return NextResponse.json({ success: true })
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'Failed to delete doctor.'
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
