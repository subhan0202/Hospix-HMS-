import { NextResponse } from 'next/server'
import { db } from '@/lib/db'

export const runtime = 'nodejs'

function expiryStatus(d: Date | null): 'expired' | 'soon' | 'ok' {
  if (!d) return 'ok'
  const n = Math.ceil((d.getTime() - Date.now()) / (24 * 3600 * 1000))
  if (n < 0) return 'expired'
  if (n <= 90) return 'soon'
  return 'ok'
}
function stockStatus(qty: number, min: number): 'out' | 'low' | 'ok' {
  if (qty <= 0) return 'out'
  if (qty <= min) return 'low'
  return 'ok'
}

export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  try {
    const body = await req.json()
    if (Number(body.quantity) < 0) return NextResponse.json({ error: 'Quantity cannot be negative.' }, { status: 400 })
    if (Number(body.purchasePrice) < 0 || Number(body.salePrice) < 0) {
      return NextResponse.json({ error: 'Prices cannot be negative.' }, { status: 400 })
    }
    const med = await db.medicine.update({
      where: { id },
      data: {
        name: body.name ? String(body.name).trim() : undefined,
        genericName: body.genericName ?? '',
        category: body.category || 'General',
        manufacturer: body.manufacturer ?? '',
        batchNo: body.batchNo ?? '',
        expiryDate: body.expiryDate ? new Date(body.expiryDate) : null,
        purchasePrice: body.purchasePrice !== undefined ? Number(body.purchasePrice) : undefined,
        salePrice: body.salePrice !== undefined ? Number(body.salePrice) : undefined,
        quantity: body.quantity !== undefined ? Number(body.quantity) : undefined,
        minStock: body.minStock !== undefined ? Number(body.minStock) : undefined,
        supplierId: body.supplierId || null,
      },
      include: { supplier: { select: { id: true, name: true } } },
    })
    return NextResponse.json({ ...med, expiryStatus: expiryStatus(med.expiryDate), stockStatus: stockStatus(med.quantity, med.minStock) })
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'Failed to update medicine.'
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  try {
    await db.medicine.delete({ where: { id } })
    return NextResponse.json({ success: true })
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'Failed to delete medicine.'
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
