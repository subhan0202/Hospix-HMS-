import { NextResponse } from 'next/server'
import { db } from '@/lib/db'

export const runtime = 'nodejs'

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url)
  const q = searchParams.get('q') || ''
  const where: Record<string, unknown> = {}
  if (q) where.name = { contains: q }
  const suppliers = await db.supplier.findMany({
    where,
    include: { _count: { select: { medicines: true } } },
    orderBy: { name: 'asc' },
  })
  return NextResponse.json(suppliers)
}

export async function POST(req: Request) {
  try {
    const body = await req.json()
    if (!body.name || String(body.name).trim().length < 2) {
      return NextResponse.json({ error: 'Supplier name is required.' }, { status: 400 })
    }
    const supplier = await db.supplier.create({
      data: {
        name: String(body.name).trim(),
        phone: body.phone || '',
        email: body.email || '',
        address: body.address || '',
      },
    })
    return NextResponse.json(supplier, { status: 201 })
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'Failed to create supplier.'
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
