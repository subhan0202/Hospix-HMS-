// CarePlus Medical Center — Database seed script
// Run with: bun run db:seed
import { db } from '../src/lib/db'
import bcrypt from 'bcryptjs'

const COLORS = ['#0ea5a4', '#6366f1', '#ec4899', '#f59e0b', '#10b981', '#8b5cf6', '#ef4444', '#14b8a6', '#f97316']

function pick<T>(arr: T[], i: number): T { return arr[i % arr.length] }
function pad(n: number, len = 4): string { return String(n).padStart(len, '0') }
function daysFromNow(d: number): Date { const t = new Date(); t.setDate(t.getDate() + d); t.setHours(0, 0, 0, 0); return t }
function dateFromNow(d: number, h = 10, m = 0): Date { const t = new Date(); t.setDate(t.getDate() + d); t.setHours(h, m, 0, 0); return t }

async function main() {
  console.log('🌱 Seeding CarePlus HMS database...')

  await db.notification.deleteMany()
  await db.invoiceItem.deleteMany()
  await db.invoice.deleteMany()
  await db.labTest.deleteMany()
  await db.medicine.deleteMany()
  await db.supplier.deleteMany()
  await db.admission.deleteMany()
  await db.bed.deleteMany()
  await db.room.deleteMany()
  await db.appointment.deleteMany()
  await db.patient.deleteMany()
  await db.doctor.deleteMany()
  await db.staff.deleteMany()
  await db.department.deleteMany()
  await db.user.deleteMany()
  await db.setting.deleteMany()

  // ── Settings ──
  const settings = [
    { key: 'hospitalName', value: 'CarePlus Medical Center' },
    { key: 'address', value: '12 Jinnah Avenue, Islamabad, Pakistan' },
    { key: 'phone', value: '+92 51 111 222 333' },
    { key: 'email', value: 'info@careplus.pk' },
    { key: 'workingHours', value: '24/7 Emergency · OPD 09:00–21:00' },
    { key: 'currency', value: 'PKR' },
    { key: 'taxRate', value: '0' },
    { key: 'logoText', value: 'CP' },
  ]
  for (const s of settings) await db.setting.create({ data: s })

  // ── Departments ──
  const deptData = [
    { name: 'Cardiology', description: 'Heart & cardiovascular care' },
    { name: 'Neurology', description: 'Nervous system disorders' },
    { name: 'Orthopedics', description: 'Bones, joints & muscles' },
    { name: 'Pediatrics', description: 'Child healthcare' },
    { name: 'Dermatology', description: 'Skin, hair & nails' },
    { name: 'Gynecology', description: "Women's reproductive health" },
    { name: 'General Medicine', description: 'Internal medicine & primary care' },
    { name: 'ENT', description: 'Ear, nose & throat' },
    { name: 'Surgery', description: 'General & specialized surgery' },
    { name: 'Emergency', description: '24/7 emergency & trauma' },
  ]
  const departments = []
  for (let i = 0; i < deptData.length; i++) {
    departments.push(await db.department.create({ data: { ...deptData[i] } }))
  }

  // ── Users ──
  const password = await bcrypt.hash('password123', 10)
  const usersData = [
    { email: 'admin@careplus.pk', name: 'Dr. Imran Qureshi', role: 'ADMIN', avatarColor: COLORS[0] },
    { email: 'doctor@careplus.pk', name: 'Dr. Ayesha Khan', role: 'DOCTOR', avatarColor: COLORS[1] },
    { email: 'reception@careplus.pk', name: 'Sana Malik', role: 'RECEPTIONIST', avatarColor: COLORS[2] },
    { email: 'nurse@careplus.pk', name: 'Fatima Noor', role: 'NURSE', avatarColor: COLORS[3] },
    { email: 'pharmacy@careplus.pk', name: 'Bilal Ahmed', role: 'PHARMACIST', avatarColor: COLORS[4] },
    { email: 'lab@careplus.pk', name: 'Usman Tariq', role: 'LAB_TECHNICIAN', avatarColor: COLORS[5] },
    { email: 'accounts@careplus.pk', name: 'Hina Raza', role: 'ACCOUNTANT', avatarColor: COLORS[6] },
  ]
  const users = []
  for (const u of usersData) {
    users.push(await db.user.create({ data: { ...u, passwordHash: password } }))
  }

  // ── Doctors ──
  const docSpecs: Record<string, string> = {
    Cardiology: 'Cardiologist', Neurology: 'Neurologist', Orthopedics: 'Orthopedic Surgeon',
    Pediatrics: 'Pediatrician', Dermatology: 'Dermatologist', Gynecology: 'Gynecologist',
    'General Medicine': 'Physician', ENT: 'ENT Specialist', Surgery: 'General Surgeon', Emergency: 'Emergency Physician',
  }
  const docNames = [
    'Dr. Ayesha Khan', 'Dr. Imran Qureshi', 'Dr. Sajid Mehmood', 'Dr. Nida Aslam', 'Dr. Kamran Akhtar',
    'Dr. Rabia Sheikh', 'Dr. Tahir Iqbal', 'Dr. Maria Yousaf', 'Dr. Faisal Rana', 'Dr. Zara Hussain',
    'Dr. Adnan Bashir', 'Dr. Sadia Anwar',
  ]
  const doctors = []
  for (let i = 0; i < docNames.length; i++) {
    const dept = departments[i % departments.length]
    const doc = await db.doctor.create({
      data: {
        doctorNo: 'DOC-' + pad(i + 1),
        name: docNames[i],
        profileColor: COLORS[i % COLORS.length],
        specialization: docSpecs[dept.name] || 'Physician',
        departmentId: dept.id,
        qualification: pick(['MBBS, FCPS', 'MBBS, MD', 'MBBS, FRCS', 'MBBS, MCPS'], i),
        experienceYears: 5 + (i % 15),
        phone: '+92 300 ' + pad(1000000 + i * 137, 7),
        email: docNames[i].toLowerCase().replace(/[^a-z]/g, '.') + '@careplus.pk',
        address: pick(['F-8 Markaz, Islamabad', 'G-11, Islamabad', 'Bahria Town, Rawalpindi', 'DHA Phase 5, Islamabad'], i),
        consultationFee: pick([1500, 2000, 2500, 3000, 3500], i),
        availableDays: 'Mon,Tue,Wed,Thu,Fri',
        availableTime: '09:00-17:00',
        status: i % 9 === 0 ? 'On Leave' : 'Active',
        userId: i === 0 ? users[1].id : i === 1 ? users[0].id : undefined,
      },
    })
    doctors.push(doc)
  }
  for (let i = 0; i < departments.length; i++) {
    await db.department.update({ where: { id: departments[i].id }, data: { headDoctorId: doctors[i].id } })
  }

  // ── Patients ──
  const firstNames = ['Ahmed', 'Bilal', 'Fatima', 'Zainab', 'Hassan', 'Ayesha', 'Omar', 'Maryam', 'Ali', 'Hira', 'Usman', 'Sara', 'Bilqees', 'Tariq', 'Nida', 'Hamza', 'Aiman', 'Faizan', 'Kiran', 'Asad', 'Mehwish', 'Rizwan', 'Saba', 'Waqar', 'Nimra', 'Junaid', 'Areeba', 'Shahid', 'Hina', 'Babar']
  const lastNames = ['Khan', 'Malik', 'Sheikh', 'Ahmed', 'Raza', 'Hussain', 'Akhtar', 'Iqbal', 'Yousaf', 'Anwar', 'Bashir', 'Noor', 'Tariq', 'Aslam', 'Mehmood']
  const bloodGroups = ['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-']
  const patients = []
  for (let i = 0; i < 48; i++) {
    const fn = pick(firstNames, i)
    const ln = pick(lastNames, i * 3)
    const gender = i % 2 === 0 ? 'Male' : 'Female'
    const dob = new Date(1955 + (i % 50), i % 12, ((i * 7) % 27) + 1)
    const regDays = -((i * 3) % 120)
    const p = await db.patient.create({
      data: {
        patientNo: 'PT-' + pad(i + 1),
        fullName: fn + ' ' + ln,
        guardianName: pick(lastNames, i + 5) + ' ' + (gender === 'Male' ? 'Khan' : 'Bibi'),
        dob,
        gender,
        bloodGroup: pick(bloodGroups, i),
        phone: '+92 3' + pick(['00', '21', '33', '45'], i) + ' ' + pad(7000000 + i * 411, 7),
        email: fn.toLowerCase() + '.' + ln.toLowerCase() + i + '@email.com',
        address: pick(['G-9, Islamabad', 'I-10, Islamabad', 'Rawalpindi Saddar', 'Bahria Town, Rawalpindi', 'F-11, Islamabad', 'Gulraiz, Rawalpindi'], i),
        emergencyContact: '+92 300 ' + pad(8000000 + i * 313, 7),
        medicalHistory: pick(['Hypertension', 'Diabetes Type 2', 'Asthma', 'None', 'Cardiac history', 'Migraine', 'Arthritis'], i),
        allergies: pick(['Penicillin', 'None', 'Pollen', 'Dust', 'None', 'Sulfa drugs'], i),
        cnic: '35202-' + pad(10000000 + i * 9999, 8),
        status: pick(['Active', 'Active', 'Active', 'Admitted', 'Discharged'], i),
        departmentId: departments[i % departments.length].id,
        createdAt: daysFromNow(regDays),
      },
    })
    patients.push(p)
  }

  // ── Rooms & Beds ──
  const roomTypes = [
    { type: 'General Ward', charge: 3000, floors: ['Ground', 'First'] },
    { type: 'Semi Private', charge: 6000, floors: ['First', 'Second'] },
    { type: 'Private Room', charge: 12000, floors: ['Second', 'Third'] },
    { type: 'ICU', charge: 25000, floors: ['Third'] },
    { type: 'Emergency', charge: 8000, floors: ['Ground'] },
  ]
  const rooms = []
  const beds = []
  let bedCounter = 1
  for (let r = 0; r < 24; r++) {
    const rt = roomTypes[r % roomTypes.length]
    const floor = pick(rt.floors, r)
    const suffix = rt.type === 'ICU' ? 'I' : rt.type === 'Emergency' ? 'E' : rt.type === 'Private Room' ? 'P' : rt.type === 'Semi Private' ? 'S' : 'G'
    const room = await db.room.create({
      data: {
        roomNo: (r < 10 ? '10' + r : '20' + (r - 10)) + suffix,
        roomType: rt.type,
        floor,
        dailyCharge: rt.charge,
      },
    })
    rooms.push(room)
    const bedCount = rt.type === 'General Ward' ? 6 : rt.type === 'Semi Private' ? 3 : rt.type === 'Emergency' ? 4 : rt.type === 'ICU' ? 2 : 1
    for (let b = 0; b < bedCount; b++) {
      const bed = await db.bed.create({
        data: {
          bedNo: 'B' + pad(bedCounter, 3),
          roomId: room.id,
          status: 'Available',
        },
      })
      beds.push(bed)
      bedCounter++
    }
  }

  // ── Appointments ──
  const apptReasons = ['Routine checkup', 'Follow-up', 'Chest pain', 'High fever', 'Headache & dizziness', 'Skin rash', 'Joint pain', 'Stomach ache', 'Child vaccination', 'Pregnancy checkup', 'Eye irritation', 'Ear pain', 'Pre-surgery consult', 'Post-op review']
  const apptTimes = ['09:00', '09:30', '10:00', '10:30', '11:00', '11:30', '12:00', '14:00', '14:30', '15:00', '15:30', '16:00']
  for (let i = 0; i < 60; i++) {
    const dayOffset = (i % 10) - 3
    const status = dayOffset < 0 ? pick(['Completed', 'Completed', 'Cancelled'], i) : dayOffset === 0 ? pick(['Confirmed', 'Pending', 'Completed'], i) : pick(['Pending', 'Confirmed'], i)
    await db.appointment.create({
      data: {
        appointmentNo: 'AP-' + pad(i + 1),
        patientId: patients[i % patients.length].id,
        doctorId: doctors[i % doctors.length].id,
        departmentId: doctors[i % doctors.length].departmentId,
        date: dateFromNow(dayOffset, 9 + (i % 8), (i % 2) * 30),
        time: pick(apptTimes, i),
        reason: pick(apptReasons, i),
        notes: '',
        status,
        createdAt: daysFromNow(dayOffset - 1),
      },
    })
  }

  // ── Admissions ──
  const diagnoses = ['Acute Appendicitis', 'Pneumonia', 'Fractured Femur', 'Myocardial Infarction', 'Stroke', 'Dengue Fever', 'Cholecystitis', 'Diabetic Ketoacidosis']
  const availableBeds = beds.filter(b => b.status === 'Available')
  for (let i = 0; i < 14; i++) {
    const bed = availableBeds[i]
    if (!bed) break
    const admitted = i < 10
    const admDate = daysFromNow(-(i + 1))
    await db.admission.create({
      data: {
        admissionNo: 'ADM-' + pad(i + 1),
        patientId: patients[i * 2].id,
        doctorId: doctors[i % doctors.length].id,
        departmentId: doctors[i % doctors.length].departmentId,
        bedId: bed.id,
        admissionDate: admDate,
        expectedDischarge: daysFromNow(admitted ? 2 : -1),
        actualDischarge: admitted ? null : daysFromNow(0),
        diagnosis: pick(diagnoses, i),
        notes: 'Admitted for observation and treatment.',
        status: admitted ? 'Admitted' : 'Discharged',
      },
    })
    await db.bed.update({ where: { id: bed.id }, data: { status: admitted ? 'Occupied' : 'Available' } })
  }
  if (availableBeds[12]) await db.bed.update({ where: { id: availableBeds[12].id }, data: { status: 'Maintenance' } })
  if (availableBeds[13]) await db.bed.update({ where: { id: availableBeds[13].id }, data: { status: 'Reserved' } })

  // ── Suppliers & Medicines ──
  const suppliersData = [
    { name: 'PharmaLink Distributors', phone: '+92 51 2345678', email: 'sales@pharmalink.pk', address: 'I-9 Industrial Area, Islamabad' },
    { name: 'MediSource Pakistan', phone: '+92 21 9988776', email: 'info@medisource.pk', address: 'Korangi, Karachi' },
    { name: 'HealthCare Supplies', phone: '+92 42 5554433', email: 'orders@hcs.pk', address: 'Gulberg, Lahore' },
  ]
  const suppliers = []
  for (const s of suppliersData) suppliers.push(await db.supplier.create({ data: s }))

  const medsData = [
    { name: 'Panadol Extra', generic: 'Paracetamol + Caffeine', category: 'Analgesic', mfr: 'GSK', price: 120, sale: 150 },
    { name: 'Augmentin 625mg', generic: 'Amoxicillin + Clavulanic Acid', category: 'Antibiotic', mfr: 'GSK', price: 480, sale: 560 },
    { name: 'Brufen 400mg', generic: 'Ibuprofen', category: 'NSAID', mfr: 'Abbott', price: 180, sale: 220 },
    { name: 'Risek 20mg', generic: 'Omeprazole', category: 'PPI', mfr: 'Getz Pharma', price: 240, sale: 290 },
    { name: 'Glucophage 500mg', generic: 'Metformin', category: 'Antidiabetic', mfr: 'Merck', price: 90, sale: 115 },
    { name: 'Tenormin 50mg', generic: 'Atenolol', category: 'Beta Blocker', mfr: 'AstraZeneca', price: 200, sale: 245 },
    { name: 'Lipitor 20mg', generic: 'Atorvastatin', category: 'Statin', mfr: 'Pfizer', price: 550, sale: 640 },
    { name: 'Ventolin Inhaler', generic: 'Salbutamol', category: 'Bronchodilator', mfr: 'GSK', price: 420, sale: 490 },
    { name: 'Ciproxin 500mg', generic: 'Ciprofloxacin', category: 'Antibiotic', mfr: 'Bayer', price: 360, sale: 420 },
    { name: 'Flagyl 400mg', generic: 'Metronidazole', category: 'Antibiotic', mfr: 'Sanofi', price: 110, sale: 140 },
    { name: 'Xanax 0.5mg', generic: 'Alprazolam', category: 'Anxiolytic', mfr: 'Pfizer', price: 160, sale: 200 },
    { name: 'Lexotanil 3mg', generic: 'Bromazepam', category: 'Anxiolytic', mfr: 'Roche', price: 180, sale: 220 },
    { name: 'Disprol Syrup', generic: 'Paracetamol', category: 'Syrup', mfr: 'GSK', price: 70, sale: 95 },
    { name: 'Hydral 25mg', generic: 'Hydrochlorothiazide', category: 'Diuretic', mfr: 'Novartis', price: 130, sale: 165 },
    { name: 'Cafergot', generic: 'Caffeine + Ergotamine', category: 'Antimigraine', mfr: 'Novartis', price: 220, sale: 270 },
    { name: 'Cefspan 400mg', generic: 'Cefixime', category: 'Antibiotic', mfr: 'Abbott', price: 390, sale: 460 },
  ]
  for (let i = 0; i < medsData.length; i++) {
    const m = medsData[i]
    const expiryMonths = i % 5 === 0 ? -2 : i % 4 === 0 ? 4 : 14 + (i % 12)
    const exp = new Date()
    exp.setMonth(exp.getMonth() + expiryMonths)
    await db.medicine.create({
      data: {
        medicineNo: 'MED-' + pad(i + 1),
        name: m.name,
        genericName: m.generic,
        category: m.category,
        manufacturer: m.mfr,
        batchNo: 'B' + (2024 + i) + '-' + pad(i + 1, 3),
        expiryDate: exp,
        purchasePrice: m.price,
        salePrice: m.sale,
        quantity: i % 5 === 0 ? 6 : 40 + (i * 7) % 200,
        minStock: 15,
        supplierId: suppliers[i % suppliers.length].id,
      },
    })
  }

  // ── Lab Tests ──
  const testNames = ['Complete Blood Count (CBC)', 'Blood Glucose Fasting', 'Lipid Profile', 'Liver Function Test (LFT)', 'Renal Function Test', 'Thyroid Profile (T3 T4 TSH)', 'HbA1c', 'Urine Routine Examination', 'COVID-19 PCR', 'Dengue NS1 Antigen', 'Chest X-Ray', 'ECG', 'Blood Grouping', 'ESR', 'Platelet Count']
  for (let i = 0; i < 30; i++) {
    const dayOffset = -((i * 2) % 20)
    const status = i % 3 === 0 ? 'Pending' : i % 3 === 1 ? 'In Progress' : 'Completed'
    await db.labTest.create({
      data: {
        testNo: 'LAB-' + pad(i + 1),
        testName: pick(testNames, i),
        patientId: patients[(i * 2) % patients.length].id,
        doctorId: doctors[i % doctors.length].id,
        date: dateFromNow(dayOffset, 9 + (i % 7), 0),
        status,
        result: status === 'Completed' ? pick(['Within normal range', 'Slightly elevated', 'Low', 'High', 'Positive', 'Negative'], i) : '',
        referenceRange: pick(['4.0–11.0 x10^9/L', '70–100 mg/dL', '< 200 mg/dL', '3.5–5.5 mEq/L', '0.4–4.0 mIU/L', 'Negative'], i),
        notes: status === 'Completed' ? 'Report verified by pathologist.' : '',
        cost: pick([500, 800, 1200, 1500, 2000, 2500, 3500], i),
      },
    })
  }

  // ── Invoices ──
  for (let i = 0; i < 30; i++) {
    const dayOffset = -((i * 3) % 45)
    const subtotal = 1500 + (i * 350) % 12000
    const discount = i % 4 === 0 ? Math.round(subtotal * 0.1) : 0
    const total = subtotal - discount
    const paid = i % 3 === 0 ? 0 : i % 3 === 1 ? Math.round(total * 0.5) : total
    const payStatus = paid === 0 ? 'Pending' : paid < total ? 'Partially Paid' : 'Paid'
    const inv = await db.invoice.create({
      data: {
        invoiceNo: 'INV-' + pad(i + 1),
        patientId: patients[(i * 3) % patients.length].id,
        doctorId: doctors[i % doctors.length].id,
        date: dateFromNow(dayOffset, 11, 0),
        discount,
        tax: 0,
        paidAmount: paid,
        paymentStatus: payStatus,
        notes: '',
      },
    })
    const itemCount = (i % 3) + 1
    const cats = ['Consultation', 'Laboratory', 'Medicines', 'Room Charges', 'Bed Charges', 'Other']
    for (let j = 0; j < itemCount; j++) {
      await db.invoiceItem.create({
        data: {
          invoiceId: inv.id,
          description: pick(['Doctor Consultation', 'CBC Test', 'Lipid Profile', 'Panadol Extra x10', 'Augmentin 625mg x6', 'Room (Private) 1 day', 'ICU Bed 2 days', 'ECG Procedure', 'X-Ray Chest', 'IV Drip'], j + i),
          category: pick(cats, j + i),
          quantity: 1 + (j % 3),
          unitPrice: pick([1500, 800, 1200, 150, 560, 12000, 50000, 500, 700, 400], j + i),
        },
      })
    }
  }

  // ── Staff ──
  const staffData = [
    { name: 'Fatima Noor', role: 'Nurse', dept: 'General Medicine' },
    { name: 'Sana Malik', role: 'Receptionist', dept: null },
    { name: 'Bilal Ahmed', role: 'Pharmacist', dept: null },
    { name: 'Usman Tariq', role: 'Lab Technician', dept: null },
    { name: 'Hina Raza', role: 'Accountant', dept: null },
    { name: 'Imran Qureshi', role: 'Admin', dept: null },
    { name: 'Akram Shah', role: 'Security', dept: null },
    { name: 'Nadia Fayyaz', role: 'Nurse', dept: 'Emergency' },
    { name: 'Rabia Anjum', role: 'Nurse', dept: 'ICU' },
    { name: 'Sadia Bibi', role: 'Nurse', dept: 'Pediatrics' },
    { name: 'Asma Latif', role: 'Receptionist', dept: null },
    { name: 'Ghulam Mustafa', role: 'Security', dept: null },
    { name: 'Tariq Jamil', role: 'Other', dept: 'Surgery' },
    { name: 'Farah Deeba', role: 'Nurse', dept: 'Cardiology' },
  ]
  for (let i = 0; i < staffData.length; i++) {
    const s = staffData[i]
    const dept = s.dept ? departments.find(d => d.name === s.dept) : null
    const userId = i === 0 ? users[3].id : i === 1 ? users[2].id : i === 2 ? users[4].id : i === 3 ? users[5].id : i === 4 ? users[6].id : i === 5 ? users[0].id : undefined
    await db.staff.create({
      data: {
        staffNo: 'STF-' + pad(i + 1),
        name: s.name,
        departmentId: dept?.id || null,
        role: s.role,
        phone: '+92 3' + pick(['00', '21', '33'], i) + ' ' + pad(6000000 + i * 2222, 7),
        email: s.name.toLowerCase().replace(/[^a-z]/g, '.') + '@careplus.pk',
        address: pick(['G-9, Islamabad', 'I-8, Islamabad', 'Rawalpindi', 'F-11, Islamabad'], i),
        joiningDate: daysFromNow(-(365 + i * 30)),
        salary: pick([45000, 55000, 65000, 80000, 120000, 90000, 40000], i),
        status: i % 11 === 0 ? 'On Leave' : 'Active',
        avatarColor: COLORS[i % COLORS.length],
        userId,
      },
    })
  }

  // ── Notifications ──
  const notifs = [
    { title: 'Low stock alert', message: 'Augmentin 625mg is below minimum stock.', type: 'warning', module: 'pharmacy' },
    { title: 'Medicine expiring soon', message: 'Ciproxin 500mg expires in 4 months.', type: 'warning', module: 'pharmacy' },
    { title: 'Pending lab report', message: '3 lab tests awaiting results.', type: 'info', module: 'laboratory' },
    { title: 'Payment pending', message: 'Invoice INV-0007 has pending balance.', type: 'danger', module: 'billing' },
    { title: 'Upcoming appointment', message: 'Dr. Ayesha Khan has 5 confirmed appointments today.', type: 'info', module: 'appointments' },
    { title: 'Bed available', message: '8 beds available in General Ward.', type: 'success', module: 'beds' },
  ]
  for (const n of notifs) await db.notification.create({ data: n })

  console.log('✅ Seed complete!')
  console.log(`   ${departments.length} departments, ${doctors.length} doctors, ${patients.length} patients`)
  console.log(`   ${rooms.length} rooms, ${beds.length} beds`)
  console.log(`   60 appointments, 14 admissions, ${medsData.length} medicines, 30 lab tests, 30 invoices, ${staffData.length} staff`)
  console.log('   Demo login: admin@careplus.pk / password123 (role: ADMIN)')
}

main()
  .catch((e) => { console.error(e); process.exit(1) })
  .finally(async () => { await db.$disconnect() })
