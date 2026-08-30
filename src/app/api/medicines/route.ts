import { NextResponse } from 'next/server'
import { db } from '@/lib/db'

export const runtime = 'nodejs'

function daysUntil(d: Date | null): number | null {
  if (!d) return null
  return Math.ceil((d.getTime() - Date.now()) / (24 * 3600 * 1000))
}
function expiryStatus(d: Date | null): 'expired' | 'soon' | 'ok' {
  const n = daysUntil(d)
  if (n === null) return 'ok'
  if (n < 0) return 'expired'
  if (n <= 90) return 'soon'
  return 'ok'
}
function stockStatus(qty: number, min: number): 'out' | 'low' | 'ok' {
  if (qty <= 0) return 'out'
  if (qty <= min) return 'low'
  return 'ok'
}

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url)
  const q = searchParams.get('q') || ''
  const category = searchParams.get('category') || ''
  const stock = searchParams.get('stock') || '' // low | out | ok
  const expiry = searchParams.get('expiry') || '' // expired | soon | ok

  const where: Record<string, unknown> = {}
  if (q) {
    where.OR = [
      { name: { contains: q } },
      { medicineNo: { contains: q } },
      { genericName: { contains: q } },
      { manufacturer: { contains: q } },
    ]
  }
  if (category) where.category = category

  let meds = await db.medicine.findMany({
    where,
    include: { supplier: { select: { id: true, name: true } } },
    orderBy: { name: 'asc' },
  })

  // Enrich with computed statuses
  let result = meds.map((m) => ({
    ...m,
    expiryStatus: expiryStatus(m.expiryDate),
    stockStatus: stockStatus(m.quantity, m.minStock),
  }))

  if (stock) result = result.filter((m) => m.stockStatus === stock)
  if (expiry) result = result.filter((m) => m.expiryStatus === expiry)

  return NextResponse.json(result)
}

export async function POST(req: Request) {
  try {
    const body = await req.json()
    if (!body.name || String(body.name).trim().length < 2) {
      return NextResponse.json({ error: 'Medicine name is required.' }, { status: 400 })
    }
    if (Number(body.quantity) < 0) return NextResponse.json({ error: 'Quantity cannot be negative.' }, { status: 400 })
    if (Number(body.purchasePrice) < 0 || Number(body.salePrice) < 0) {
      return NextResponse.json({ error: 'Prices cannot be negative.' }, { status: 400 })
    }
    const count = await db.medicine.count()
    const medicineNo = 'MED-' + String(count + 1).padStart(4, '0')
    const med = await db.medicine.create({
      data: {
        medicineNo,
        name: String(body.name).trim(),
        genericName: body.genericName || '',
        category: body.category || 'General',
        manufacturer: body.manufacturer || '',
        batchNo: body.batchNo || '',
        expiryDate: body.expiryDate ? new Date(body.expiryDate) : null,
        purchasePrice: Number(body.purchasePrice) || 0,
        salePrice: Number(body.salePrice) || 0,
        quantity: Number(body.quantity) || 0,
        minStock: Number(body.minStock) || 10,
        supplierId: body.supplierId || null,
      },
      include: { supplier: { select: { id: true, name: true } } },
    })
    return NextResponse.json({ ...med, expiryStatus: expiryStatus(med.expiryDate), stockStatus: stockStatus(med.quantity, med.minStock) }, { status: 201 })
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'Failed to create medicine.'
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
