import { NextResponse } from 'next/server'
import { db } from '@/lib/db'

export const runtime = 'nodejs'

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url)
  const q = searchParams.get('q') || ''
  const status = searchParams.get('status') || ''
  const where: Record<string, unknown> = {}
  if (status) where.paymentStatus = status
  if (q) {
    where.OR = [
      { invoiceNo: { contains: q } },
      { patient: { fullName: { contains: q } } },
      { patient: { patientNo: { contains: q } } },
    ]
  }
  const invoices = await db.invoice.findMany({
    where,
    include: {
      patient: { select: { id: true, patientNo: true, fullName: true, phone: true } },
      doctor: { select: { id: true, name: true } },
      items: true,
    },
    orderBy: { date: 'desc' },
    take: 200,
  })
  const result = invoices.map((inv) => {
    const subtotal = inv.items.reduce((s, it) => s + it.quantity * it.unitPrice, 0)
    const total = Math.max(0, subtotal - inv.discount + inv.tax)
    const balance = Math.max(0, total - inv.paidAmount)
    return { ...inv, subtotal, total, balance }
  })
  return NextResponse.json(result)
}

export async function POST(req: Request) {
  try {
    const body = await req.json()
    if (!body.patientId) return NextResponse.json({ error: 'Patient is required.' }, { status: 400 })
    if (!Array.isArray(body.items) || body.items.length === 0) {
      return NextResponse.json({ error: 'At least one invoice item is required.' }, { status: 400 })
    }
    if (Number(body.discount) < 0) return NextResponse.json({ error: 'Discount cannot be negative.' }, { status: 400 })
    if (Number(body.paidAmount) < 0) return NextResponse.json({ error: 'Paid amount cannot be negative.' }, { status: 400 })

    const count = await db.invoice.count()
    const invoiceNo = 'INV-' + String(count + 1).padStart(4, '0')

    const subtotal = body.items.reduce((s: number, it: { quantity: number; unitPrice: number }) => s + (Number(it.quantity) || 0) * (Number(it.unitPrice) || 0), 0)
    const total = Math.max(0, subtotal - (Number(body.discount) || 0) + (Number(body.tax) || 0))
    const paid = Number(body.paidAmount) || 0
    const paymentStatus = paid <= 0 ? 'Pending' : paid < total ? 'Partially Paid' : 'Paid'

    const inv = await db.invoice.create({
      data: {
        invoiceNo,
        patientId: body.patientId,
        doctorId: body.doctorId || null,
        date: body.date ? new Date(body.date) : new Date(),
        discount: Number(body.discount) || 0,
        tax: Number(body.tax) || 0,
        paidAmount: paid,
        paymentStatus,
        notes: body.notes || '',
        items: {
          create: body.items.map((it: { description: string; category?: string; quantity: number; unitPrice: number }) => ({
            description: it.description,
            category: it.category || 'Other',
            quantity: Number(it.quantity) || 1,
            unitPrice: Number(it.unitPrice) || 0,
          })),
        },
      },
      include: {
        patient: { select: { id: true, patientNo: true, fullName: true, phone: true } },
        doctor: { select: { id: true, name: true } },
        items: true,
      },
    })
    const retTotal = Math.max(0, inv.items.reduce((s, it) => s + it.quantity * it.unitPrice, 0) - inv.discount + inv.tax)
    const retBalance = Math.max(0, retTotal - inv.paidAmount)
    return NextResponse.json({ ...inv, subtotal: inv.items.reduce((s, it) => s + it.quantity * it.unitPrice, 0), total: retTotal, balance: retBalance }, { status: 201 })
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'Failed to create invoice.'
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
