import { NextResponse } from 'next/server'
import { db } from '@/lib/db'

export const runtime = 'nodejs'

function startOfDay(d = new Date()) { const x = new Date(d); x.setHours(0, 0, 0, 0); return x }
function endOfDay(d = new Date()) { const x = new Date(d); x.setHours(23, 59, 59, 999); return x }

export async function GET() {
  const [patients, doctors, staff, beds, apptsToday, pendingAppts, meds, labs, invoices, allInvoices] = await Promise.all([
    db.patient.count(),
    db.doctor.count(),
    db.staff.count(),
    db.bed.groupBy({ by: ['status'], _count: { _all: true } }),
    db.appointment.count({ where: { date: { gte: startOfDay(), lte: endOfDay() } } }),
    db.appointment.count({ where: { status: 'Pending' } }),
    db.medicine.findMany({ select: { quantity: true, minStock: true, expiryDate: true } }),
    db.labTest.count({ where: { status: { in: ['Pending', 'In Progress'] } } }),
    db.invoice.findMany({ where: { date: { gte: startOfDay(), lte: endOfDay() } }, include: { items: true } }),
    db.invoice.findMany({ include: { items: true } }),
  ])

  const bedMap: Record<string, number> = {}
  for (const b of beds) bedMap[b.status] = b._count._all

  const lowStockMeds = meds.filter((m) => m.quantity <= m.minStock).length
  const now = Date.now()
  const expiredMeds = meds.filter((m) => m.expiryDate && new Date(m.expiryDate).getTime() < now).length

  const todaysRevenue = invoices.reduce((sum, inv) => {
    const subtotal = inv.items.reduce((s, it) => s + it.quantity * it.unitPrice, 0)
    return sum + Math.max(0, subtotal - inv.discount + inv.tax)
  }, 0)

  const pendingInvoices = allInvoices.filter((inv) => {
    const subtotal = inv.items.reduce((s, it) => s + it.quantity * it.unitPrice, 0)
    const total = Math.max(0, subtotal - inv.discount + inv.tax)
    return inv.paidAmount < total
  }).length

  // ── Charts ──
  // Patient registrations last 7 days
  const patientChart = []
  for (let i = 6; i >= 0; i--) {
    const d = new Date(); d.setDate(d.getDate() - i)
    const count = await db.patient.count({ where: { createdAt: { gte: startOfDay(d), lte: endOfDay(d) } } })
    patientChart.push({ label: d.toLocaleDateString('en-US', { weekday: 'short' }), count })
  }
  // Appointment status distribution
  const apptStatuses = await db.appointment.groupBy({ by: ['status'], _count: { _all: true } })
  const apptColors: Record<string, string> = { Pending: '#f59e0b', Confirmed: '#0ea5a4', Completed: '#10b981', Cancelled: '#ef4444' }
  const appointmentStats = apptStatuses.map((s) => ({ name: s.status, value: s._count._all, color: apptColors[s.status] || '#94a3b8' }))

  // Revenue last 7 days
  const revenueChart = []
  for (let i = 6; i >= 0; i--) {
    const d = new Date(); d.setDate(d.getDate() - i)
    const dayInvoices = await db.invoice.findMany({ where: { date: { gte: startOfDay(d), lte: endOfDay(d) } }, include: { items: true } })
    const amt = dayInvoices.reduce((sum, inv) => sum + Math.max(0, inv.items.reduce((s, it) => s + it.quantity * it.unitPrice, 0) - inv.discount + inv.tax), 0)
    revenueChart.push({ label: d.toLocaleDateString('en-US', { weekday: 'short' }), amount: amt })
  }

  // Department stats
  const departments = await db.department.findMany({ include: { _count: { select: { doctors: true, patients: true } } } })
  const departmentStats = departments.map((d) => ({ name: d.name, doctors: d._count.doctors, patients: d._count.patients }))

  // ── Recent activity ──
  const [recentPatients, recentAppointments, upcomingAppointments, recentInvoices] = await Promise.all([
    db.patient.findMany({ take: 5, orderBy: { createdAt: 'desc' }, include: { department: { select: { name: true } } } }),
    db.appointment.findMany({ take: 5, orderBy: { date: 'desc' }, include: { patient: { select: { fullName: true, patientNo: true } }, doctor: { select: { name: true } } } }),
    db.appointment.findMany({ where: { date: { gte: new Date() }, status: { in: ['Pending', 'Confirmed'] } }, take: 5, orderBy: { date: 'asc' }, include: { patient: { select: { fullName: true, patientNo: true } }, doctor: { select: { name: true } } } }),
    db.invoice.findMany({ take: 5, orderBy: { date: 'desc' }, include: { patient: { select: { fullName: true, patientNo: true } }, items: true } }),
  ])

  const recentInvoicesWithTotals = recentInvoices.map((inv) => {
    const subtotal = inv.items.reduce((s, it) => s + it.quantity * it.unitPrice, 0)
    const total = Math.max(0, subtotal - inv.discount + inv.tax)
    return { id: inv.id, invoiceNo: inv.invoiceNo, date: inv.date, patient: inv.patient, total, paid: inv.paidAmount, paymentStatus: inv.paymentStatus }
  })

  return NextResponse.json({
    stats: {
      totalPatients: patients,
      totalDoctors: doctors,
      totalStaff: staff,
      todaysAppointments: apptsToday,
      pendingAppointments: pendingAppts,
      availableBeds: bedMap['Available'] || 0,
      occupiedBeds: bedMap['Occupied'] || 0,
      reservedBeds: bedMap['Reserved'] || 0,
      maintenanceBeds: bedMap['Maintenance'] || 0,
      totalBeds: Object.values(bedMap).reduce((a, b) => a + b, 0),
      todaysRevenue,
      lowStockMeds,
      expiredMeds,
      pendingLabs: labs,
      pendingInvoices,
    },
    charts: {
      patientRegistrations: patientChart,
      appointmentStats,
      revenueByDay: revenueChart,
      departmentStats,
    },
    recent: {
      patients: recentPatients,
      appointments: recentAppointments,
      upcoming: upcomingAppointments,
      invoices: recentInvoicesWithTotals,
    },
  })
}
