import { NextResponse } from 'next/server'
import { db } from '@/lib/db'

export const runtime = 'nodejs'

function calcAge(dob: Date | null): number | null {
  if (!dob) return null
  return Math.floor((Date.now() - dob.getTime()) / (365.25 * 24 * 3600 * 1000))
}

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const patient = await db.patient.findUnique({
    where: { id },
    include: {
      department: { select: { id: true, name: true } },
      appointments: {
        include: { doctor: { select: { id: true, name: true, specialization: true } }, department: { select: { id: true, name: true } } },
        orderBy: { date: 'desc' },
        take: 50,
      },
      admissions: {
        include: { doctor: { select: { id: true, name: true } }, bed: { include: { room: { select: { roomNo: true, roomType: true } } } } },
        orderBy: { admissionDate: 'desc' },
        take: 50,
      },
      labTests: {
        include: { doctor: { select: { id: true, name: true } } },
        orderBy: { date: 'desc' },
        take: 50,
      },
      invoices: {
        include: { items: true, doctor: { select: { id: true, name: true } } },
        orderBy: { date: 'desc' },
        take: 50,
      },
    },
  })
  if (!patient) return NextResponse.json({ error: 'Patient not found.' }, { status: 404 })
  return NextResponse.json({ ...patient, age: calcAge(patient.dob) })
}

export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  try {
    const body = await req.json()
    if (!body.fullName || String(body.fullName).trim().length < 3) {
      return NextResponse.json({ error: 'Full name must be at least 3 characters.' }, { status: 400 })
    }
    if (body.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.email)) {
      return NextResponse.json({ error: 'Invalid email format.' }, { status: 400 })
    }
    if (body.cnic) {
      const existing = await db.patient.findFirst({ where: { cnic: body.cnic, NOT: { id } } })
      if (existing) return NextResponse.json({ error: 'A patient with this CNIC already exists.' }, { status: 400 })
    }
    const patient = await db.patient.update({
      where: { id },
      data: {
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
    return NextResponse.json({ ...patient, age: calcAge(patient.dob) })
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'Failed to update patient.'
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  try {
    const hasAppts = await db.appointment.count({ where: { patientId: id } })
    const hasAdmissions = await db.admission.count({ where: { patientId: id } })
    const hasInvoices = await db.invoice.count({ where: { patientId: id } })
    if (hasAppts || hasAdmissions || hasInvoices) {
      return NextResponse.json({
        error: `Cannot delete patient with existing records (${hasAppts} appointments, ${hasAdmissions} admissions, ${hasInvoices} invoices).`,
      }, { status: 400 })
    }
    await db.patient.delete({ where: { id } })
    return NextResponse.json({ success: true })
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'Failed to delete patient.'
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
