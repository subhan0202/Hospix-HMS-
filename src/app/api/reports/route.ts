import { NextResponse } from 'next/server'
import { db } from '@/lib/db'

export const runtime = 'nodejs'

function parseRange(from?: string, to?: string) {
  const start = from ? new Date(from) : new Date(Date.now() - 30 * 24 * 3600 * 1000)
  start.setHours(0, 0, 0, 0)
  const end = to ? new Date(to) : new Date()
  end.setHours(23, 59, 59, 999)
  return { start, end }
}

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url)
  const type = searchParams.get('type') || 'overview'
  const from = searchParams.get('from') || undefined
  const to = searchParams.get('to') || undefined
  const { start, end } = parseRange(from, to)

  if (type === 'patient') {
    const patients = await db.patient.findMany({
      where: { createdAt: { gte: start, lte: end } },
      include: { department: { select: { name: true } }, _count: { select: { appointments: true, admissions: true, invoices: true } } },
      orderBy: { createdAt: 'desc' },
    })
    return NextResponse.json({ rows: patients, summary: { total: patients.length, active: patients.filter(p => p.status === 'Active').length, admitted: patients.filter(p => p.status === 'Admitted').length } })
  }

  if (type === 'appointment') {
    const appts = await db.appointment.findMany({
      where: { date: { gte: start, lte: end } },
      include: { patient: { select: { fullName: true, patientNo: true } }, doctor: { select: { name: true } }, department: { select: { name: true } } },
      orderBy: { date: 'desc' },
    })
    const summary = {
      total: appts.length,
      completed: appts.filter(a => a.status === 'Completed').length,
      cancelled: appts.filter(a => a.status === 'Cancelled').length,
      pending: appts.filter(a => a.status === 'Pending').length,
      confirmed: appts.filter(a => a.status === 'Confirmed').length,
    }
    return NextResponse.json({ rows: appts, summary })
  }

  if (type === 'revenue') {
    const invoices = await db.invoice.findMany({
      where: { date: { gte: start, lte: end } },
      include: { patient: { select: { fullName: true, patientNo: true } }, items: true },
      orderBy: { date: 'desc' },
    })
    const rows = invoices.map(inv => {
      const subtotal = inv.items.reduce((s, it) => s + it.quantity * it.unitPrice, 0)
      const total = Math.max(0, subtotal - inv.discount + inv.tax)
      const balance = Math.max(0, total - inv.paidAmount)
      return { invoiceNo: inv.invoiceNo, date: inv.date, patient: inv.patient.fullName, subtotal, discount: inv.discount, total, paid: inv.paidAmount, balance, status: inv.paymentStatus }
    })
    const summary = {
      totalInvoices: rows.length,
      totalRevenue: rows.reduce((s, r) => s + r.total, 0),
      totalCollected: rows.reduce((s, r) => s + r.paid, 0),
      totalOutstanding: rows.reduce((s, r) => s + r.balance, 0),
    }
    return NextResponse.json({ rows, summary })
  }

  if (type === 'pharmacy') {
    const meds = await db.medicine.findMany({ include: { supplier: { select: { name: true } } }, orderBy: { name: 'asc' } })
    const now = Date.now()
    const rows = meds.map(m => {
      const expDays = m.expiryDate ? Math.ceil((m.expiryDate.getTime() - now) / (24 * 3600 * 1000)) : null
      return {
        medicineNo: m.medicineNo, name: m.name, category: m.category, manufacturer: m.manufacturer,
        quantity: m.quantity, minStock: m.minStock, salePrice: m.salePrice,
        stockValue: m.quantity * m.purchasePrice,
        expiryDate: m.expiryDate, expiryStatus: expDays === null ? 'ok' : expDays < 0 ? 'expired' : expDays <= 90 ? 'soon' : 'ok',
        supplier: m.supplier?.name || '—',
      }
    })
    const summary = {
      totalMedicines: rows.length,
      lowStock: rows.filter(r => r.quantity <= r.minStock).length,
      expired: rows.filter(r => r.expiryStatus === 'expired').length,
      expiringSoon: rows.filter(r => r.expiryStatus === 'soon').length,
      stockValue: rows.reduce((s, r) => s + r.stockValue, 0),
    }
    return NextResponse.json({ rows, summary })
  }

  if (type === 'laboratory') {
    const tests = await db.labTest.findMany({
      where: { date: { gte: start, lte: end } },
      include: { patient: { select: { fullName: true, patientNo: true } }, doctor: { select: { name: true } } },
      orderBy: { date: 'desc' },
    })
    const summary = {
      total: tests.length,
      completed: tests.filter(t => t.status === 'Completed').length,
      inProgress: tests.filter(t => t.status === 'In Progress').length,
      pending: tests.filter(t => t.status === 'Pending').length,
      revenue: tests.reduce((s, t) => s + t.cost, 0),
    }
    return NextResponse.json({ rows: tests, summary })
  }

  if (type === 'admission') {
    const admissions = await db.admission.findMany({
      where: { admissionDate: { gte: start, lte: end } },
      include: { patient: { select: { fullName: true, patientNo: true } }, doctor: { select: { name: true } }, bed: { include: { room: { select: { roomNo: true, roomType: true } } } } },
      orderBy: { admissionDate: 'desc' },
    })
    const summary = {
      total: admissions.length,
      admitted: admissions.filter(a => a.status === 'Admitted').length,
      discharged: admissions.filter(a => a.status === 'Discharged').length,
      transferred: admissions.filter(a => a.status === 'Transferred').length,
    }
    return NextResponse.json({ rows: admissions, summary })
  }

  if (type === 'bed') {
    const beds = await db.bed.findMany({ include: { room: { select: { roomNo: true, roomType: true, floor: true } } }, orderBy: { bedNo: 'asc' } })
    const summary = {
      total: beds.length,
      available: beds.filter(b => b.status === 'Available').length,
      occupied: beds.filter(b => b.status === 'Occupied').length,
      reserved: beds.filter(b => b.status === 'Reserved').length,
      maintenance: beds.filter(b => b.status === 'Maintenance').length,
      occupancyRate: beds.length ? Math.round((beds.filter(b => b.status === 'Occupied').length / beds.length) * 100) : 0,
    }
    return NextResponse.json({ rows: beds, summary })
  }

  if (type === 'doctor') {
    const doctors = await db.doctor.findMany({
      include: { department: { select: { name: true } }, _count: { select: { appointments: true, admissions: true } } },
      orderBy: { name: 'asc' },
    })
    const rows = doctors.map(d => ({
      doctorNo: d.doctorNo, name: d.name, specialization: d.specialization, department: d.department?.name || '—',
      qualification: d.qualification, experienceYears: d.experienceYears, consultationFee: d.consultationFee,
      appointments: d._count.appointments, admissions: d._count.admissions, status: d.status,
    }))
    return NextResponse.json({ rows, summary: { total: rows.length, active: rows.filter(r => r.status === 'Active').length } })
  }

  // overview
  const [patients, doctors, staff, appts, admissions, invoices, meds, beds, labs] = await Promise.all([
    db.patient.count(),
    db.doctor.count(),
    db.staff.count(),
    db.appointment.count({ where: { date: { gte: start, lte: end } } }),
    db.admission.count({ where: { admissionDate: { gte: start, lte: end } } }),
    db.invoice.findMany({ where: { date: { gte: start, lte: end } }, include: { items: true } }),
    db.medicine.findMany({ select: { quantity: true, minStock: true, expiryDate: true } }),
    db.bed.groupBy({ by: ['status'], _count: { _all: true } }),
    db.labTest.count({ where: { date: { gte: start, lte: end } } }),
  ])
  const revenue = invoices.reduce((s, inv) => s + Math.max(0, inv.items.reduce((x, it) => x + it.quantity * it.unitPrice, 0) - inv.discount + inv.tax), 0)
  const bedMap: Record<string, number> = {}
  for (const b of beds) bedMap[b.status] = b._count._all
  const now = Date.now()
  return NextResponse.json({
    summary: {
      patients, doctors, staff, appointments: appts, admissions, labs,
      revenue,
      lowStockMeds: meds.filter(m => m.quantity <= m.minStock).length,
      expiredMeds: meds.filter(m => m.expiryDate && m.expiryDate.getTime() < now).length,
      totalBeds: Object.values(bedMap).reduce((a, b) => a + b, 0),
      occupiedBeds: bedMap['Occupied'] || 0,
      availableBeds: bedMap['Available'] || 0,
      period: { start, end },
    }
  })
}
