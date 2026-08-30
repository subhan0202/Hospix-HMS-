import { NextResponse } from 'next/server'
import { db } from '@/lib/db'

export const runtime = 'nodejs'

export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  try {
    const body = await req.json()
    if (body.salary !== undefined && Number(body.salary) < 0) {
      return NextResponse.json({ error: 'Salary cannot be negative.' }, { status: 400 })
    }
    const staff = await db.staff.update({
      where: { id },
      data: {
        name: body.name ? String(body.name).trim() : undefined,
        departmentId: body.departmentId || null,
        role: body.role,
        phone: body.phone,
        email: body.email,
        address: body.address,
        joiningDate: body.joiningDate ? new Date(body.joiningDate) : undefined,
        salary: body.salary !== undefined ? Number(body.salary) : undefined,
        status: body.status,
        avatarColor: body.avatarColor,
      },
      include: { department: { select: { id: true, name: true } } },
    })
    return NextResponse.json(staff)
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'Failed to update staff.'
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  try {
    await db.staff.delete({ where: { id } })
    return NextResponse.json({ success: true })
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'Failed to delete staff.'
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
