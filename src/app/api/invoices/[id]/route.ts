import { NextResponse } from 'next/server'
import { db } from '@/lib/db'

export const runtime = 'nodejs'

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const inv = await db.invoice.findUnique({
    where: { id },
    include: {
      patient: { select: { id: true, patientNo: true, fullName: true, phone: true, address: true, gender: true, bloodGroup: true } },
      doctor: { select: { id: true, name: true, specialization: true } },
      items: true,
    },
  })
  if (!inv) return NextResponse.json({ error: 'Invoice not found.' }, { status: 404 })
  const subtotal = inv.items.reduce((s, it) => s + it.quantity * it.unitPrice, 0)
  const total = Math.max(0, subtotal - inv.discount + inv.tax)
  const balance = Math.max(0, total - inv.paidAmount)
  return NextResponse.json({ ...inv, subtotal, total, balance })
}

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  try {
    const body = await req.json()

    // Handle payment-only update
    if (body.paidAmount !== undefined && body.items === undefined) {
      const current = await db.invoice.findUnique({ where: { id }, include: { items: true } })
      if (!current) return NextResponse.json({ error: 'Invoice not found.' }, { status: 404 })

      const subtotal = current.items.reduce((s, it) => s + it.quantity * it.unitPrice, 0)
      const total = Math.max(0, subtotal - current.discount + current.tax)
      const incomingPayment = Math.max(0, Number(body.paidAmount) || 0)
      const mode = body.mode === 'set' ? 'set' : 'add'
      const existingPaid = Math.max(0, Number(current.paidAmount) || 0)
      const nextPaid = mode === 'set' ? incomingPayment : existingPaid + incomingPayment
      const paid = Math.min(nextPaid, total)
      const paymentStatus = paid <= 0 ? 'Pending' : paid < total ? 'Partially Paid' : 'Paid'
      const inv = await db.invoice.update({ where: { id }, data: { paidAmount: paid, paymentStatus, notes: body.notes ?? current.notes }, include: { patient: { select: { id: true, patientNo: true, fullName: true, phone: true } }, doctor: { select: { id: true, name: true } }, items: true } })
      const sub = inv.items.reduce((s, it) => s + it.quantity * it.unitPrice, 0)
      const t = Math.max(0, sub - inv.discount + inv.tax)
      return NextResponse.json({ ...inv, subtotal: sub, total: t, balance: Math.max(0, t - inv.paidAmount) })
    }

    // Full update with items
    if (Array.isArray(body.items)) {
      const subtotal = body.items.reduce((s: number, it: { quantity: number; unitPrice: number }) => s + (Number(it.quantity) || 0) * (Number(it.unitPrice) || 0), 0)
      const total = Math.max(0, subtotal - (Number(body.discount) || 0) + (Number(body.tax) || 0))
      const paid = Number(body.paidAmount) || 0
      const paymentStatus = paid <= 0 ? 'Pending' : paid < total ? 'Partially Paid' : 'Paid'
      // Replace items
      await db.invoiceItem.deleteMany({ where: { invoiceId: id } })
      const inv = await db.invoice.update({
        where: { id },
        data: {
          patientId: body.patientId,
          doctorId: body.doctorId || null,
          date: body.date ? new Date(body.date) : new Date(),
          discount: Number(body.discount) || 0,
          tax: Number(body.tax) || 0,
          paidAmount: paid,
          paymentStatus,
          notes: body.notes || '',
          items: { create: body.items.map((it: { description: string; category?: string; quantity: number; unitPrice: number }) => ({ description: it.description, category: it.category || 'Other', quantity: Number(it.quantity) || 1, unitPrice: Number(it.unitPrice) || 0 })) },
        },
        include: { patient: { select: { id: true, patientNo: true, fullName: true, phone: true } }, doctor: { select: { id: true, name: true } }, items: true },
      })
      const sub = inv.items.reduce((s, it) => s + it.quantity * it.unitPrice, 0)
      const t = Math.max(0, sub - inv.discount + inv.tax)
      return NextResponse.json({ ...inv, subtotal: sub, total: t, balance: Math.max(0, t - inv.paidAmount) })
    }

    return NextResponse.json({ error: 'Nothing to update.' }, { status: 400 })
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'Failed to update invoice.'
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  try {
    await db.invoiceItem.deleteMany({ where: { invoiceId: id } })
    await db.invoice.delete({ where: { id } })
    return NextResponse.json({ success: true })
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'Failed to delete invoice.'
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
