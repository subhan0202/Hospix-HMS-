import { NextResponse } from 'next/server'
import { db } from '@/lib/db'

export const runtime = 'nodejs'

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url)
  const q = searchParams.get('q') || ''
  const role = searchParams.get('role') || ''
  const departmentId = searchParams.get('departmentId') || ''
  const status = searchParams.get('status') || ''
  const where: Record<string, unknown> = {}
  if (q) {
    where.OR = [
      { name: { contains: q } },
      { staffNo: { contains: q } },
      { phone: { contains: q } },
      { email: { contains: q } },
    ]
  }
  if (role) where.role = role
  if (departmentId) where.departmentId = departmentId
  if (status) where.status = status
  const staff = await db.staff.findMany({
    where,
    include: { department: { select: { id: true, name: true } } },
    orderBy: { name: 'asc' },
  })
  return NextResponse.json(staff)
}

export async function POST(req: Request) {
  try {
    const body = await req.json()
    if (!body.name || String(body.name).trim().length < 3) {
      return NextResponse.json({ error: 'Staff name must be at least 3 characters.' }, { status: 400 })
    }
    if (body.salary !== undefined && Number(body.salary) < 0) {
      return NextResponse.json({ error: 'Salary cannot be negative.' }, { status: 400 })
    }
    const count = await db.staff.count()
    const staffNo = 'STF-' + String(count + 1).padStart(4, '0')
    const staff = await db.staff.create({
      data: {
        staffNo,
        name: String(body.name).trim(),
        departmentId: body.departmentId || null,
        role: body.role || 'Other',
        phone: body.phone || '',
        email: body.email || '',
        address: body.address || '',
        joiningDate: body.joiningDate ? new Date(body.joiningDate) : new Date(),
        salary: Number(body.salary) || 0,
        status: body.status || 'Active',
        avatarColor: body.avatarColor || '#0ea5a4',
      },
      include: { department: { select: { id: true, name: true } } },
    })
    return NextResponse.json(staff, { status: 201 })
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'Failed to create staff.'
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
