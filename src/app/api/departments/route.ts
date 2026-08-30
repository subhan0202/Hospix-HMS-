import { NextResponse } from 'next/server'
import { db } from '@/lib/db'

export const runtime = 'nodejs'

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url)
  const q = searchParams.get('q') || ''
  const where: Record<string, unknown> = {}
  if (q) where.name = { contains: q }

  const departments = await db.department.findMany({
    where,
    include: {
      headDoctor: { select: { id: true, name: true } },
      _count: { select: { doctors: true, patients: true, staff: true } },
    },
    orderBy: { name: 'asc' },
  })
  return NextResponse.json(departments)
}

export async function POST(req: Request) {
  try {
    const body = await req.json()
    if (!body.name || String(body.name).trim().length < 2) {
      return NextResponse.json({ error: 'Department name is required.' }, { status: 400 })
    }
    const existing = await db.department.findUnique({ where: { name: String(body.name).trim() } })
    if (existing) return NextResponse.json({ error: 'A department with this name already exists.' }, { status: 400 })
    const dept = await db.department.create({
      data: {
        name: String(body.name).trim(),
        description: body.description || '',
        headDoctorId: body.headDoctorId || null,
      },
      include: { headDoctor: { select: { id: true, name: true } } },
    })
    return NextResponse.json(dept, { status: 201 })
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'Failed to create department.'
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
