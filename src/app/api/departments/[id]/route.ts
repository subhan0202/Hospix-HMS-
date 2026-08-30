import { NextResponse } from 'next/server'
import { db } from '@/lib/db'

export const runtime = 'nodejs'

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const dept = await db.department.findUnique({
    where: { id },
    include: {
      headDoctor: { select: { id: true, name: true, specialization: true } },
      doctors: { include: { department: { select: { name: true } } }, orderBy: { name: 'asc' } },
      _count: { select: { patients: true, staff: true } },
    },
  })
  if (!dept) return NextResponse.json({ error: 'Department not found.' }, { status: 404 })
  return NextResponse.json(dept)
}

export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  try {
    const body = await req.json()
    if (!body.name || String(body.name).trim().length < 2) {
      return NextResponse.json({ error: 'Department name is required.' }, { status: 400 })
    }
    const existing = await db.department.findFirst({ where: { name: String(body.name).trim(), NOT: { id } } })
    if (existing) return NextResponse.json({ error: 'A department with this name already exists.' }, { status: 400 })
    const dept = await db.department.update({
      where: { id },
      data: {
        name: String(body.name).trim(),
        description: body.description || '',
        headDoctorId: body.headDoctorId || null,
      },
      include: { headDoctor: { select: { id: true, name: true } } },
    })
    return NextResponse.json(dept)
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'Failed to update department.'
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  try {
    const hasDoctors = await db.doctor.count({ where: { departmentId: id } })
    if (hasDoctors) {
      return NextResponse.json({ error: `Cannot delete department with ${hasDoctors} assigned doctors.` }, { status: 400 })
    }
    await db.department.delete({ where: { id } })
    return NextResponse.json({ success: true })
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'Failed to delete department.'
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
