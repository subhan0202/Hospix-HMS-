// Shared TypeScript types for CarePlus HMS

export type Role =
  | 'ADMIN'
  | 'DOCTOR'
  | 'RECEPTIONIST'
  | 'NURSE'
  | 'PHARMACIST'
  | 'LAB_TECHNICIAN'
  | 'ACCOUNTANT'

export interface SessionUser {
  id: string
  email: string
  name: string
  role: Role
  avatarColor: string
}

export interface Department {
  id: string
  name: string
  description: string
  headDoctorId: string | null
  headDoctor?: { id: string; name: string } | null
  _count?: { doctors: number; patients: number; staff: number }
  createdAt: string
}

export interface Doctor {
  id: string
  doctorNo: string
  name: string
  profileColor: string
  specialization: string
  departmentId: string | null
  department?: { id: string; name: string } | null
  qualification: string
  experienceYears: number
  phone: string
  email: string
  address: string
  consultationFee: number
  availableDays: string
  availableTime: string
  status: string
  _count?: { appointments: number }
  createdAt: string
}

export interface Patient {
  id: string
  patientNo: string
  fullName: string
  guardianName: string
  dob: string | null
  gender: string
  bloodGroup: string
  phone: string
  email: string
  address: string
  emergencyContact: string
  medicalHistory: string
  allergies: string
  cnic: string
  status: string
  departmentId: string | null
  department?: { id: string; name: string } | null
  age?: number
  _count?: { appointments: number; admissions: number; invoices: number; labTests: number }
  createdAt: string
}

export interface Appointment {
  id: string
  appointmentNo: string
  patientId: string
  doctorId: string
  departmentId: string | null
  date: string
  time: string
  reason: string
  notes: string
  status: string
  patient?: { id: string; patientNo: string; fullName: string; phone: string }
  doctor?: { id: string; name: string; specialization: string }
  department?: { id: string; name: string } | null
  createdAt: string
}

export interface Room {
  id: string
  roomNo: string
  roomType: string
  floor: string
  dailyCharge: number
  beds?: Bed[]
  _count?: { beds: number }
}

export interface Bed {
  id: string
  bedNo: string
  roomId: string
  status: string
  room?: { id: string; roomNo: string; roomType: string; floor: string; dailyCharge: number }
  admissions?: { id: string; patient: { id: string; fullName: string; patientNo: string } }[]
}

export interface Admission {
  id: string
  admissionNo: string
  patientId: string
  doctorId: string
  departmentId: string | null
  bedId: string
  admissionDate: string
  expectedDischarge: string | null
  actualDischarge: string | null
  diagnosis: string
  notes: string
  status: string
  patient?: { id: string; patientNo: string; fullName: string; phone: string }
  doctor?: { id: string; name: string }
  department?: { id: string; name: string } | null
  bed?: { id: string; bedNo: string; room: { id: string; roomNo: string; roomType: string } }
  createdAt: string
}

export interface Supplier {
  id: string
  name: string
  phone: string
  email: string
  address: string
  _count?: { medicines: number }
}

export interface Medicine {
  id: string
  medicineNo: string
  name: string
  genericName: string
  category: string
  manufacturer: string
  batchNo: string
  expiryDate: string | null
  purchasePrice: number
  salePrice: number
  quantity: number
  minStock: number
  supplierId: string | null
  supplier?: { id: string; name: string } | null
  expiryStatus?: 'expired' | 'soon' | 'ok'
  stockStatus?: 'low' | 'ok' | 'out'
}

export interface LabTest {
  id: string
  testNo: string
  testName: string
  patientId: string
  doctorId: string | null
  date: string
  status: string
  result: string
  referenceRange: string
  notes: string
  cost: number
  patient?: { id: string; patientNo: string; fullName: string }
  doctor?: { id: string; name: string } | null
  createdAt: string
}

export interface InvoiceItem {
  id: string
  invoiceId: string
  description: string
  category: string
  quantity: number
  unitPrice: number
  total?: number
}

export interface Invoice {
  id: string
  invoiceNo: string
  patientId: string
  doctorId: string | null
  date: string
  discount: number
  tax: number
  paidAmount: number
  paymentStatus: string
  notes: string
  patient?: { id: string; patientNo: string; fullName: string; phone: string }
  doctor?: { id: string; name: string } | null
  items?: InvoiceItem[]
  subtotal?: number
  total?: number
  balance?: number
  createdAt: string
}

export interface Staff {
  id: string
  staffNo: string
  name: string
  departmentId: string | null
  department?: { id: string; name: string } | null
  role: string
  phone: string
  email: string
  address: string
  joiningDate: string
  salary: number
  status: string
  avatarColor: string
}

export interface Notification {
  id: string
  title: string
  message: string
  type: string
  module: string
  read: boolean
  createdAt: string
}

export interface DashboardStats {
  totalPatients: number
  totalDoctors: number
  totalStaff: number
  todaysAppointments: number
  pendingAppointments: number
  availableBeds: number
  occupiedBeds: number
  totalBeds: number
  todaysRevenue: number
  lowStockMeds: number
  pendingLabs: number
  pendingInvoices: number
}

export interface DashboardCharts {
  patientRegistrations: { label: string; count: number }[]
  appointmentStats: { name: string; value: number; color?: string }[]
  revenueByDay: { label: string; amount: number }[]
  departmentStats: { name: string; doctors: number; patients: number }[]
}

export interface RecentActivity {
  patients: Patient[]
  appointments: Appointment[]
  upcoming: Appointment[]
  invoices: Invoice[]
}

// Role-based module access map
export const ROLE_MODULES: Record<Role, { all: boolean; modules: string[] }> = {
  ADMIN: { all: true, modules: [] },
  DOCTOR: { all: false, modules: ['dashboard', 'patients', 'appointments', 'laboratory', 'admissions', 'departments'] },
  RECEPTIONIST: { all: false, modules: ['dashboard', 'patients', 'appointments', 'admissions', 'beds', 'billing', 'departments'] },
  NURSE: { all: false, modules: ['dashboard', 'patients', 'admissions', 'beds', 'appointments', 'laboratory'] },
  PHARMACIST: { all: false, modules: ['dashboard', 'pharmacy'] },
  LAB_TECHNICIAN: { all: false, modules: ['dashboard', 'laboratory'] },
  ACCOUNTANT: { all: false, modules: ['dashboard', 'billing', 'reports', 'patients'] },
}

export function canAccess(role: Role, moduleId: string): boolean {
  const cfg = ROLE_MODULES[role]
  if (cfg.all) return true
  return cfg.modules.includes(moduleId)
}

export const ROLE_LABELS: Record<Role, string> = {
  ADMIN: 'Administrator',
  DOCTOR: 'Doctor',
  RECEPTIONIST: 'Receptionist',
  NURSE: 'Nurse',
  PHARMACIST: 'Pharmacist',
  LAB_TECHNICIAN: 'Lab Technician',
  ACCOUNTANT: 'Accountant',
}
