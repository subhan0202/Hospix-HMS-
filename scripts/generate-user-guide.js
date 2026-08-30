// CarePlus HMS — User Guide .docx generator
// Uses docx-js with R1 cover recipe + MC-1 Medical Blue palette.
// Run: bun run scripts/generate-user-guide.js

const {
  Document, Packer, Paragraph, TextRun, Header, Footer, PageBreak,
  AlignmentType, HeadingLevel, PageNumber, NumberFormat, SectionType,
  Table, TableRow, TableCell, WidthType, BorderStyle, ShadingType,
  TableLayoutType, TableOfContents, LevelFormat,
} = require('docx')
const fs = require('fs')
const path = require('path')

// ───────────────────────── Palette: MC-1 Medical Blue ─────────────────────────
const P = {
  bg: 'F5F8FC', primary: '1A5276', accent: '2E86C1',
  cover: { titleColor: '1A5276', subtitleColor: '606060', metaColor: '707070', footerColor: 'A0A0A0' },
  table: { headerBg: '2E86C1', headerText: 'FFFFFF', accentLine: '1A5276', innerLine: 'D0DDE8', surface: 'EDF3F8' },
  body: '1A1A1A', secondary: '606060', callout: { tip: 'EAF6EF', tipBorder: '2ECC71', note: 'EAF2FB', noteBorder: '2E86C1', warn: 'FDF1E6', warnBorder: 'E67E22' },
}
const c = (hex) => hex.replace('#', '')

// ───────────────────────── Border helpers ─────────────────────────
const noBorders = {
  top: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
  bottom: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
  left: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
  right: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
}
const allNoBorders = {
  ...noBorders,
  insideHorizontal: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
  insideVertical: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
}
const thinLine = (color) => ({ style: BorderStyle.SINGLE, size: 4, color })
const tblBorders = {
  top: thinLine(P.table.accentLine), bottom: thinLine(P.table.accentLine),
  left: thinLine(P.table.innerLine), right: thinLine(P.table.innerLine),
  insideHorizontal: thinLine(P.table.innerLine), insideVertical: thinLine(P.table.innerLine),
}

// ───────────────────────── Paragraph builders ─────────────────────────
const FONT = { ascii: 'Calibri', eastAsia: 'Microsoft YaHei' }
const HFONT = { ascii: 'Calibri', eastAsia: 'SimHei' }

function h1(text) {
  return new Paragraph({
    heading: HeadingLevel.HEADING_1,
    spacing: { before: 400, after: 180 },
    children: [new TextRun({ text, bold: true, size: 32, color: c(P.primary), font: HFONT })],
  })
}
function h2(text) {
  return new Paragraph({
    heading: HeadingLevel.HEADING_2,
    spacing: { before: 300, after: 140 },
    children: [new TextRun({ text, bold: true, size: 28, color: c(P.primary), font: HFONT })],
  })
}
function h3(text) {
  return new Paragraph({
    heading: HeadingLevel.HEADING_3,
    spacing: { before: 240, after: 100 },
    children: [new TextRun({ text, bold: true, size: 24, color: c(P.accent), font: HFONT })],
  })
}
function p(text, opts = {}) {
  return new Paragraph({
    alignment: AlignmentType.JUSTIFIED,
    spacing: { line: 312, after: 120 },
    children: [new TextRun({ text, size: 22, color: c(P.body), font: FONT, ...opts })],
  })
}
function pRich(runs, opts = {}) {
  return new Paragraph({
    alignment: AlignmentType.JUSTIFIED,
    spacing: { line: 312, after: 120 },
    children: runs.map((r) => new TextRun({ size: 22, color: c(P.body), font: FONT, ...r })),
    ...opts,
  })
}
function bullet(text, level = 0) {
  return new Paragraph({
    spacing: { line: 312, after: 60 },
    indent: { left: 360 + level * 360, hanging: 240 },
    children: [
      new TextRun({ text: '•  ', size: 22, color: c(P.accent), font: FONT, bold: true }),
      new TextRun({ text, size: 22, color: c(P.body), font: FONT }),
    ],
  })
}
function numbered(n, text) {
  return new Paragraph({
    spacing: { line: 312, after: 80 },
    indent: { left: 480, hanging: 360 },
    children: [
      new TextRun({ text: `${n}.  `, size: 22, color: c(P.primary), font: FONT, bold: true }),
      new TextRun({ text, size: 22, color: c(P.body), font: FONT }),
    ],
  })
}
function code(text) {
  return new Paragraph({
    spacing: { line: 276, before: 80, after: 80 },
    indent: { left: 240 },
    shading: { type: ShadingType.CLEAR, fill: 'F2F4F7' },
    border: { left: { style: BorderStyle.SINGLE, size: 12, color: c(P.accent), space: 6 } },
    children: [new TextRun({ text, size: 20, color: '1A1A1A', font: { ascii: 'Consolas', eastAsia: 'Consolas' } })],
  })
}
function caption(text) {
  return new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: { before: 60, after: 200 },
    children: [new TextRun({ text, size: 18, color: c(P.secondary), italics: true, font: FONT })],
  })
}
function callout(label, text, kind = 'note') {
  const bg = P.callout[kind], border = P.callout[kind + 'Border']
  return new Paragraph({
    spacing: { line: 300, before: 120, after: 160 },
    indent: { left: 120, right: 120 },
    shading: { type: ShadingType.CLEAR, fill: bg },
    border: { left: { style: BorderStyle.SINGLE, size: 18, color: border, space: 8 } },
    children: [
      new TextRun({ text: `${label}: `, bold: true, size: 22, color: c(border), font: HFONT }),
      new TextRun({ text, size: 22, color: c(P.body), font: FONT }),
    ],
  })
}
function spacer(twips = 120) {
  return new Paragraph({ spacing: { before: twips, after: 0 }, children: [new TextRun({ text: '' })] })
}

// ───────────────────────── Table builder ─────────────────────────
function makeTable(headers, rows, widths) {
  const headerRow = new TableRow({
    tableHeader: true,
    cantSplit: true,
    children: headers.map((h, i) => new TableCell({
      width: { size: widths[i], type: WidthType.PERCENTAGE },
      shading: { type: ShadingType.CLEAR, fill: P.table.headerBg },
      margins: { top: 80, bottom: 80, left: 100, right: 100 },
      children: [new Paragraph({
        alignment: AlignmentType.LEFT,
        children: [new TextRun({ text: h, bold: true, size: 20, color: P.table.headerText, font: HFONT })],
      })],
    })),
  })
  const bodyRows = rows.map((r, ri) => new TableRow({
    cantSplit: true,
    children: r.map((cell, i) => new TableCell({
      width: { size: widths[i], type: WidthType.PERCENTAGE },
      shading: { type: ShadingType.CLEAR, fill: ri % 2 === 1 ? P.table.surface : 'FFFFFF' },
      margins: { top: 70, bottom: 70, left: 100, right: 100 },
      children: [new Paragraph({
        spacing: { line: 276 },
        children: [new TextRun({ text: String(cell), size: 20, color: c(P.body), font: FONT })],
      })],
    })),
  }))
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    layout: TableLayoutType.FIXED,
    borders: tblBorders,
    rows: [headerRow, ...bodyRows],
  })
}
function tableTitle(text) {
  return new Paragraph({
    spacing: { before: 160, after: 80 },
    keepNext: true,
    children: [new TextRun({ text, bold: true, size: 20, color: c(P.primary), font: HFONT })],
  })
}

// ───────────────────────── Field reference builder ─────────────────────────
function fieldRef(items) {
  // items: [{ field, desc }]
  return makeTable(
    ['Field', 'Description'],
    items.map((it) => [it.field, it.desc]),
    [28, 72]
  )
}

// ───────────────────────── Cover (R1 recipe) ─────────────────────────
function buildCover() {
  const padL = 1200, padR = 800
  const titleLines = ['Hospital Management', 'System — User Guide']
  const titlePt = 36
  const titleSize = titlePt * 2
  const accentLeft = { style: BorderStyle.SINGLE, size: 8, color: P.accent, space: 12 }
  const children = []

  // Top whitespace
  children.push(new Paragraph({ spacing: { before: 3200 } }))

  // English label
  children.push(new Paragraph({
    indent: { left: padL, right: padR }, spacing: { after: 500 },
    border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: P.accent, space: 8 } },
    children: [new TextRun({
      text: 'C A R E P L U S   M E D I C A L   C E N T E R',
      size: 18, color: P.accent, font: HFONT, characterSpacing: 40,
    })],
  }))

  // Title
  for (let i = 0; i < titleLines.length; i++) {
    children.push(new Paragraph({
      indent: { left: padL },
      spacing: { after: i < titleLines.length - 1 ? 100 : 300, line: Math.ceil(titlePt * 23), lineRule: 'atLeast' },
      children: [new TextRun({
        text: titleLines[i], size: titleSize, bold: true,
        color: P.cover.titleColor, font: { eastAsia: 'SimHei', ascii: 'Arial' },
      })],
    }))
  }

  // Subtitle
  children.push(new Paragraph({
    indent: { left: padL }, spacing: { after: 800 },
    children: [new TextRun({
      text: 'Complete User Manual and System Usage Guide',
      size: 26, color: P.cover.subtitleColor, font: { eastAsia: 'Microsoft YaHei', ascii: 'Arial' },
    })],
  }))

  // Meta lines
  const metaLines = [
    'Application: CarePlus Medical Center — Hospital Management System',
    'Version: 1.0.0',
    'Technology: Next.js 16 · TypeScript · Tailwind CSS · Prisma (SQLite)',
    `Document Date: ${new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}`,
  ]
  for (const line of metaLines) {
    children.push(new Paragraph({
      indent: { left: padL + 200 }, spacing: { after: 80 },
      border: { left: accentLeft },
      children: [new TextRun({
        text: line, size: 22, color: P.cover.metaColor,
        font: { eastAsia: 'Microsoft YaHei', ascii: 'Arial' },
      })],
    }))
  }

  // Bottom whitespace
  children.push(new Paragraph({ spacing: { before: 2800 } }))

  // Footer
  children.push(new Paragraph({
    indent: { left: padL, right: padR },
    border: { top: { style: BorderStyle.SINGLE, size: 2, color: P.accent, space: 8 } },
    spacing: { before: 200 },
    children: [
      new TextRun({ text: 'CarePlus Medical Center', size: 16, color: P.cover.footerColor, font: { ascii: 'Arial' } }),
      new TextRun({ text: '                                        ' }),
      new TextRun({ text: 'Hospital Management System v1.0.0', size: 16, color: P.cover.footerColor, font: { ascii: 'Arial' } }),
    ],
  }))

  return [new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    layout: TableLayoutType.FIXED,
    borders: allNoBorders,
    rows: [new TableRow({
      height: { value: 16838, rule: 'exact' },
      children: [new TableCell({
        shading: { type: ShadingType.CLEAR, fill: P.bg },
        borders: noBorders,
        children,
      })],
    })],
  })]
}

// ───────────────────────── Footer (page number) ─────────────────────────
function pageNumFooter() {
  return new Footer({
    children: [new Paragraph({
      alignment: AlignmentType.CENTER,
      children: [new TextRun({ children: [PageNumber.CURRENT], size: 18, color: '808080', font: FONT })],
    })],
  })
}
function headerBar(text) {
  return new Header({
    children: [new Paragraph({
      alignment: AlignmentType.RIGHT,
      border: { bottom: { style: BorderStyle.SINGLE, size: 4, color: c(P.accent), space: 4 } },
      children: [new TextRun({ text, size: 18, color: '808080', font: FONT, italics: true })],
    })],
  })
}

// ───────────────────────── Body content ─────────────────────────
const body = []

// ===== Section 1: Introduction =====
body.push(h1('1. Introduction'))
body.push(h2('1.1 About the Application'))
body.push(p('The Hospital Management System (HMS) is a comprehensive web-based application built for CarePlus Medical Center. It provides an integrated platform to manage the day-to-day operations of a modern hospital, including patient registration, doctor scheduling, appointments, inpatient admissions, bed and room allocation, pharmacy inventory, laboratory testing, billing and invoicing, staff records, and operational reporting.'))
body.push(p('The system is designed as a single-page dashboard application. After a user logs in, the entire workspace — sidebar navigation, top bar, dashboard, and all modules — is accessible from one screen. There are no separate page reloads; each module loads instantly within the main content area.'))
body.push(h2('1.2 Purpose'))
body.push(p('The primary purpose of the system is to consolidate fragmented hospital workflows into a single, auditable, and easy-to-use platform. It replaces manual registers and spreadsheets with structured digital records, enables role-based access so each staff member sees only the modules relevant to their job, and provides real-time visibility into hospital performance through a live dashboard.'))
body.push(h2('1.3 Intended Users'))
body.push(p('The system is intended for use by hospital administrative and clinical staff. Seven user roles are supported: Administrator, Doctor, Receptionist, Nurse, Pharmacist, Lab Technician, and Accountant. Each role is granted access to a specific set of modules appropriate to their responsibilities.'))
body.push(h2('1.4 Key Benefits'))
body.push(bullet('Centralized records for patients, doctors, staff, and inventory in one searchable database.'))
body.push(bullet('Role-based access control that restricts each user to the modules they are authorized to use.'))
body.push(bullet('Live dashboard with statistics, charts, and alerts so managers can monitor operations at a glance.'))
body.push(bullet('Automated validation that prevents duplicate records, invalid dates, and conflicting appointments.'))
body.push(bullet('Printable documents for invoices, lab reports, and patient profiles.'))
body.push(bullet('Built-in reporting module with date-range filtering and CSV export for analysis and record-keeping.'))

// ===== Section 2: System Requirements =====
body.push(h1('2. System Requirements'))
body.push(p('The application is a full-stack web project. The following requirements are based on the actual project configuration.'))
body.push(h2('2.1 Runtime Environment'))
body.push(tableTitle('Table 2-1: Server-Side Requirements'))
body.push(makeTable(
  ['Requirement', 'Specification'],
  [
    ['Runtime', 'Node.js (compatible with the Bun runtime used in development)'],
    ['Framework', 'Next.js 16.1.x (App Router)'],
    ['Language', 'TypeScript 5.x'],
    ['Database', 'SQLite (via Prisma ORM 6.x)'],
    ['Package Manager', 'Bun (recommended) or npm / yarn'],
    ['Operating System', 'Cross-platform: Windows, macOS, or Linux'],
  ],
  [35, 65]
))
body.push(h2('2.2 Client (Browser) Requirements'))
body.push(bullet('A modern evergreen browser: Google Chrome, Microsoft Edge, Mozilla Firefox, or Safari (latest two versions).'))
body.push(bullet('JavaScript enabled.'))
body.push(bullet('Minimum screen width 360 px for mobile; 1280 px or wider recommended for desktop.'))
body.push(bullet('A stable network connection to the application server.'))
body.push(h2('2.3 Hardware Guidance'))
body.push(p('A standard desktop or laptop with at least 4 GB RAM and a dual-core processor is sufficient for both running the server and browsing the application. For production deployments with many concurrent users, allocate additional memory according to expected load.'))
body.push(callout('Note', 'Versions listed above reflect the dependencies declared in the project at the time this guide was written. Run the install command in Section 5 to obtain the exact resolved versions.', 'note'))

// ===== Section 3: Installation and Setup =====
body.push(h1('3. Installation and Setup Guide'))
body.push(p('This section provides a beginner-friendly setup procedure for running the CarePlus Hospital Management System on a local development machine.'))
body.push(h2('3.1 Step 1 — Open the Project'))
body.push(numbered(1, 'Extract or clone the project folder to a local directory.'))
body.push(numbered(2, 'Open the folder in Visual Studio Code (or your preferred editor).'))
body.push(h2('3.2 Step 2 — Install Dependencies'))
body.push(p('The project uses Bun as the primary package manager. From the project root, run:'))
body.push(code('bun install'))
body.push(p('If Bun is not installed, you may use npm instead:'))
body.push(code('npm install'))
body.push(h2('3.3 Step 3 — Configure the Database'))
body.push(p('The project uses a SQLite database file. The database location is defined by the DATABASE_URL environment variable in the .env file. Verify that the following line exists in the .env file:'))
body.push(code('DATABASE_URL="file:/home/z/my-project/db/custom.db"'))
body.push(p('Push the Prisma schema to the database to create all tables:'))
body.push(code('bun run db:push'))
body.push(h2('3.4 Step 4 — Seed Sample Data'))
body.push(p('To populate the database with realistic sample data (departments, doctors, patients, rooms, beds, appointments, medicines, invoices, staff, and demo user accounts), run the seed script:'))
body.push(code('bun run db:seed'))
body.push(callout('Tip', 'Seeding is optional but strongly recommended for a first-time install. It creates the demo user accounts listed in Section 4 and gives you a fully populated dashboard to explore.', 'tip'))
body.push(h2('3.5 Step 5 — Start the Development Server'))
body.push(code('bun run dev'))
body.push(p('The server starts on port 3000. Once running, open the application in your browser via the Preview Panel (do not navigate to localhost URLs directly if you are in a sandboxed environment — use the provided Preview button).'))
body.push(h2('3.6 Step 6 — Log In'))
body.push(p('Use any of the demo accounts documented in Section 4 to sign in. The default credentials for all demo accounts use the password: password123.'))
body.push(callout('Warning', 'The seed script deletes all existing data before inserting fresh sample records. Do not run it on a production database containing real patient information.', 'warn'))

// ===== Section 4: Login and Authentication =====
body.push(h1('4. Login and Authentication'))
body.push(h2('4.1 The Login Screen'))
body.push(p('The login screen is the first page shown when the application loads. It is divided into two panels: a branded left panel describing the system, and a right panel containing the sign-in form plus a list of quick-login demo accounts.'))
body.push(h2('4.2 Login Procedure'))
body.push(numbered(1, 'Enter your registered email address in the Email field.'))
body.push(numbered(2, 'Enter your password in the Password field. Use the eye icon on the right of the field to toggle password visibility.'))
body.push(numbered(3, 'Click the "Sign in to dashboard" button.'))
body.push(numbered(4, 'If the credentials are valid, you are taken to the Dashboard. If they are invalid, an error toast appears: "Invalid credentials."'))
body.push(h2('4.3 Quick Demo Login'))
body.push(p('For convenience, the login screen lists six demo accounts as buttons. Clicking any one of them immediately signs you in as that user — no typing required. This is the fastest way to explore the system and compare role-based views.'))
body.push(tableTitle('Table 4-1: Demo User Accounts (password for all: password123)'))
body.push(makeTable(
  ['Email', 'Name', 'Role', 'Access Scope'],
  [
    ['admin@careplus.pk', 'Dr. Imran Qureshi', 'Administrator', 'Full access to all modules'],
    ['doctor@careplus.pk', 'Dr. Ayesha Khan', 'Doctor', 'Patients, appointments, laboratory, admissions, departments'],
    ['reception@careplus.pk', 'Sana Malik', 'Receptionist', 'Patients, appointments, admissions, beds, billing, departments'],
    ['nurse@careplus.pk', 'Fatima Noor', 'Nurse', 'Patients, admissions, beds, appointments, laboratory'],
    ['pharmacy@careplus.pk', 'Bilal Ahmed', 'Pharmacist', 'Pharmacy only'],
    ['lab@careplus.pk', 'Usman Tariq', 'Lab Technician', 'Laboratory only'],
    ['accounts@careplus.pk', 'Hina Raza', 'Accountant', 'Billing, reports, patients'],
  ],
  [28, 22, 16, 34]
))
body.push(h2('4.4 Logout'))
body.push(p('To sign out, click your user avatar in the top-right corner of the top bar to open the user menu, then click "Logout". You are returned to the login screen.'))
body.push(h2('4.5 Password Change'))
body.push(p('A dedicated password-change feature is available in the Settings module under the "User Account" tab. In the current demo build, changing the password displays an informational notice that this function is disabled in demo mode.'))
body.push(h2('4.6 Authentication Errors'))
body.push(tableTitle('Table 4-2: Common Login Errors'))
body.push(makeTable(
  ['Error Message', 'Cause', 'Resolution'],
  [
    ['Invalid credentials.', 'Email not found, or password does not match the stored hash.', 'Check the email spelling and use password123 for demo accounts.'],
    ['Email and password are required.', 'One or both fields were left blank.', 'Fill in both fields before submitting.'],
    ['Login failed.', 'An unexpected server error occurred.', 'Confirm the development server is running and the database is seeded.'],
  ],
  [32, 33, 35]
))
body.push(h2('4.7 Role-Based Access'))
body.push(p('Immediately after login, the sidebar only shows the modules the logged-in user is permitted to access. A user attempting to use a module outside their role will not see it in the navigation. The full role-to-module permission matrix is documented in Section 21.'))
body.push(callout('Note', 'Authentication in this build is demo-grade: credentials are verified against bcrypt-hashed records in the database, and the session is held in the browser. For a production deployment, harden authentication with httpOnly signed cookies and server-side middleware enforcement.', 'note'))

// ===== Section 5: Dashboard =====
body.push(h1('5. Dashboard'))
body.push(p('The Dashboard is the default landing screen after login. It provides a real-time operational snapshot of the hospital. All figures are computed live from the database and refresh automatically every 60 seconds.'))
body.push(h2('5.1 Summary Statistic Cards'))
body.push(p('The top of the dashboard displays eight statistic cards. Each card shows a metric, a short hint, and an icon. Clicking any card navigates to the related module.'))
body.push(tableTitle('Table 5-1: Dashboard Statistic Cards'))
body.push(makeTable(
  ['Card', 'What It Shows', 'Why It Is Useful'],
  [
    ['Total Patients', 'Count of all registered patients.', 'Tracks the overall patient base.'],
    ['Total Doctors', 'Count of all doctors on staff.', 'Monitors clinical workforce size.'],
    ['Appointments Today', 'Appointments scheduled for the current date.', 'Shows same-day clinical load.'],
    ['Available Beds', 'Beds currently free for new admissions.', 'Critical for bed management decisions.'],
    ['Total Staff', 'Count of all non-doctor staff records.', 'Tracks operational headcount.'],
    ['Today\'s Revenue', 'Sum of invoice totals created today (PKR).', 'Daily financial performance indicator.'],
    ['Pending Appointments', 'Appointments with status "Pending".', 'Highlights appointments needing confirmation.'],
    ['Pending Invoices', 'Invoices with an outstanding balance.', 'Flags unpaid bills for follow-up.'],
  ],
  [24, 40, 36]
))
body.push(h2('5.2 Alert Banners'))
body.push(p('Below the statistic cards, colored alert banners appear when the system detects conditions that require attention. Each alert is clickable and navigates to the relevant module.'))
body.push(bullet('Amber alert: number of medicines low on stock (links to Pharmacy).'))
body.push(bullet('Red alert: number of expired medicines (links to Pharmacy).'))
body.push(bullet('Blue alert: number of lab tests pending results (links to Laboratory).'))
body.push(h2('5.3 Charts'))
body.push(p('Four charts visualize trends and distributions. They are rendered with the Recharts library and update automatically with live data.'))
body.push(tableTitle('Table 5-2: Dashboard Charts'))
body.push(makeTable(
  ['Chart', 'Type', 'Description'],
  [
    ['Patient Registrations', 'Line chart', 'New patient registrations over the last 7 days.'],
    ['Appointment Status', 'Pie chart', 'Distribution of appointments by status (Pending, Confirmed, Completed, Cancelled).'],
    ['Revenue (7 days)', 'Bar chart', 'Daily collected revenue over the last 7 days.'],
    ['Department Statistics', 'Grouped bar chart', 'Number of doctors and patients per department.'],
  ],
  [28, 20, 52]
))
body.push(h2('5.4 Recent Activity Panels'))
body.push(p('Four panels list the most recent records across key areas. Each panel has a "View all" button that opens the full module.'))
body.push(bullet('Recent Patients — the five most recently registered patients with their department and status.'))
body.push(bullet('Upcoming Appointments — the next five scheduled appointments with patient, doctor, date, and time.'))
body.push(bullet('Recent Payments — the five most recent invoices with the patient, total, and payment status.'))
body.push(bullet('Recent Appointments — the five most recently created appointments.'))
body.push(h2('5.5 Bed Occupancy Summary'))
body.push(p('A summary card at the bottom of the dashboard shows the current bed occupancy breakdown: Available, Occupied, Reserved, and Maintenance counts, giving an at-a-glance view of ward capacity.'))
body.push(h2('5.6 Notifications'))
body.push(p('The bell icon in the top bar displays a badge with the count of unread notifications. Clicking the bell opens a popover listing all notifications, each color-coded by type (info, warning, danger, success). Use "Mark all read" to clear the unread count. Notifications are documented in detail in Section 20.'))

// ===== Section 6: Navigation and Sidebar =====
body.push(h1('6. Navigation and Sidebar'))
body.push(p('The application uses a fixed left sidebar for primary navigation and a top bar for contextual actions. The sidebar groups modules into logical sections and filters them according to the logged-in user\'s role.'))
body.push(h2('6.1 Sidebar Structure'))
body.push(p('Modules are grouped under the following headings:'))
body.push(tableTitle('Table 6-1: Sidebar Module Groups'))
body.push(makeTable(
  ['Group', 'Modules', 'Purpose'],
  [
    ['Overview', 'Dashboard', 'Operational snapshot and KPIs.'],
    ['Clinical', 'Patients, Doctors, Appointments, Departments', 'Core clinical records and scheduling.'],
    ['Ward', 'Admissions, Beds & Rooms', 'Inpatient management and bed allocation.'],
    ['Services', 'Pharmacy, Laboratory', 'Medicine inventory and lab diagnostics.'],
    ['Finance', 'Billing', 'Invoicing, payments, and outstanding balances.'],
    ['Administration', 'Staff, Reports, Settings', 'Human resources, analytics, and configuration.'],
  ],
  [18, 42, 40]
))
body.push(h2('6.2 Menu Items'))
body.push(p('The complete list of menu items, in the order they appear, is: Dashboard, Patients, Doctors, Appointments, Departments, Admissions, Beds & Rooms, Pharmacy, Laboratory, Billing, Staff, Reports, Settings.'))
body.push(h2('6.3 Top Bar'))
body.push(p('The top bar contains: a hamburger button (visible on mobile only) to toggle the sidebar drawer; the current module title; a global search field; the notifications bell; a light/dark theme toggle; and the user avatar menu (profile, settings, logout).'))
body.push(h2('6.4 Role Filtering'))
body.push(p('The sidebar automatically hides modules the current user is not permitted to access. For example, a Pharmacist sees only "Dashboard" and "Pharmacy", while an Administrator sees every module.'))
body.push(h2('6.5 Footer'))
body.push(p('A footer runs across the bottom of the content area. It displays the hospital name, the text "Hospital Management System", the version number (v1.0.0), and a copyright line with the current year. The footer sticks to the bottom of the viewport when content is short and is pushed down naturally when content exceeds one screen.'))
body.push(h2('6.6 Mobile Behavior'))
body.push(p('On screens narrower than 1024 px, the sidebar collapses off-canvas. A hamburger button in the top bar opens the sidebar as a slide-in drawer with a dark overlay. Tapping the overlay or selecting a module closes the drawer.'))

// ===== Section 7: Patient Management =====
body.push(h1('7. Patient Management'))
body.push(p('The Patients module is the central registry of all individuals registered at the hospital. It supports full CRUD operations (create, read, update, delete), search, filtering, and a detailed multi-tab patient profile.'))
body.push(h2('7.1 Opening the Patients Module'))
body.push(p('Click "Patients" in the sidebar. The module opens with a data table listing all registered patients, a search field, and filters for status, gender, and department.'))
body.push(h2('7.2 The Patient List'))
body.push(p('The table displays the following columns: Patient (avatar, name, patient number, gender, age), Contact (phone, blood group), Department, CNIC, Registered date, Status, and Actions (edit, delete). Clicking any row opens the patient profile. Pagination controls at the bottom let you change the page size and navigate pages.'))
body.push(h2('7.3 Adding a Patient'))
body.push(numbered(1, 'Click the "Add Patient" button in the top-right of the page header.'))
body.push(numbered(2, 'Complete the form fields described in Table 7-1. Fields marked with an asterisk are required.'))
body.push(numbered(3, 'Click "Add Patient" to save. A success toast confirms the patient was created, and the table refreshes.'))
body.push(numbered(4, 'The system automatically assigns a unique Patient ID in the format PT-0001, PT-0002, and so on.'))
body.push(h2('7.4 Editing a Patient'))
body.push(numbered(1, 'Click the pencil icon in the Actions column of the patient row, or open the patient profile and choose edit.'))
body.push(numbered(2, 'Modify the desired fields.'))
body.push(numbered(3, 'Click "Save Changes" to persist the update.'))
body.push(h2('7.5 Deleting a Patient'))
body.push(numbered(1, 'Click the trash icon in the Actions column.'))
body.push(numbered(2, 'A confirmation dialog appears explaining the action is permanent.'))
body.push(numbered(3, 'Click "Delete" to confirm, or "Cancel" to abort.'))
body.push(callout('Warning', 'A patient cannot be deleted if they have existing appointments, admissions, or invoices. The system blocks deletion and reports the dependent record counts. Remove or reassign those records first.', 'warn'))
body.push(h2('7.6 Searching and Filtering'))
body.push(p('The search field matches against patient name, patient number, phone, and CNIC. Three filter dropdowns refine the list: Status (Active, Admitted, Discharged, Inactive), Gender (Male, Female, Other), and Department. Filters combine with the search term.'))
body.push(h2('7.7 Patient Profile'))
body.push(p('Clicking a patient row opens a detailed profile organized into six tabs: Personal, Medical, Visits (appointments), Labs, Billing, and Admissions. The profile header shows the patient\'s avatar, name, patient number, age, gender, blood group, contact details, and current status.'))
body.push(p('At the bottom of the profile, four quick-action buttons let you jump directly to related modules pre-loaded with this patient: Book Appointment, Request Lab Test, Create Invoice, and Admit Patient. A "Print Profile" button produces a printable version of the profile.'))
body.push(h2('7.8 Patient Form Fields'))
body.push(tableTitle('Table 7-1: Patient Form Fields'))
body.push(fieldRef([
  ['Full Name *', 'The patient\'s full legal name. Minimum 3 characters. Required.'],
  ['Guardian Name', 'Father\'s, husband\'s, or guardian\'s name.'],
  ['Date of Birth', 'The patient\'s date of birth. Used to auto-calculate age.'],
  ['Gender', 'Male, Female, or Other.'],
  ['Blood Group', 'A+, A-, B+, B-, O+, O-, AB+, AB-, or Unknown.'],
  ['CNIC / National ID', 'National identity number. Must be unique — duplicate values are rejected.'],
  ['Phone', 'Primary contact number.'],
  ['Email', 'Email address. Must be a valid email format if provided.'],
  ['Emergency Contact', 'Phone number of an emergency contact person.'],
  ['Status', 'Active, Admitted, Discharged, or Inactive. Defaults to Active.'],
  ['Department', 'The department the patient is primarily associated with (optional).'],
  ['Address', 'Residential address.'],
  ['Medical History', 'Free-text notes on prior conditions (e.g., hypertension, diabetes).'],
  ['Allergies', 'Known allergies (e.g., penicillin, pollen).'],
]))

// ===== Section 8: Doctor Management =====
body.push(h1('8. Doctor Management'))
body.push(p('The Doctors module maintains the registry of all medical practitioners. It supports CRUD operations, search and filtering, and a doctor profile with appointments and earnings.'))
body.push(h2('8.1 The Doctor List'))
body.push(p('The table shows: Doctor (avatar, name, doctor number, specialization), Department, Contact (phone, email), Consultation Fee, Experience (years), Status, and Actions. Search matches name, doctor number, phone, and specialization. Filters are available for Status and Department.'))
body.push(h2('8.2 Adding a Doctor'))
body.push(numbered(1, 'Click "Add Doctor".'))
body.push(numbered(2, 'Fill in the form fields (see Table 8-1).'))
body.push(numbered(3, 'Optionally pick a profile color from the preset color palette — this sets the avatar background.'))
body.push(numbered(4, 'Click "Add Doctor" to save. A unique Doctor ID (DOC-0001, etc.) is assigned automatically.'))
body.push(h2('8.3 Editing and Deleting'))
body.push(p('Use the pencil icon to edit a doctor\'s details, or the trash icon to delete. Deletion is blocked if the doctor has existing appointments or admissions. If the doctor is a department head, the head-doctor link is cleared before deletion.'))
body.push(h2('8.4 Doctor Profile'))
body.push(p('Clicking a doctor row opens a profile with three tabs: Profile (full personal and professional details), Appointments (the doctor\'s appointment history), and Earnings (a summary of total billed, collected, and outstanding amounts derived from the doctor\'s linked invoices, plus an invoice history list). A Print button produces a hard copy.'))
body.push(h2('8.5 Doctor Form Fields'))
body.push(tableTitle('Table 8-1: Doctor Form Fields'))
body.push(fieldRef([
  ['Name *', 'Doctor\'s full name. Minimum 3 characters. Required.'],
  ['Specialization', 'Clinical specialty (e.g., Cardiologist, Neurologist).'],
  ['Department', 'The department the doctor belongs to.'],
  ['Qualification', 'Degrees and credentials (e.g., MBBS, FCPS).'],
  ['Experience (years)', 'Years of professional experience. Must be zero or positive.'],
  ['Phone / Email', 'Contact details. Email must be valid if provided.'],
  ['Address', 'Practice or residential address.'],
  ['Consultation Fee', 'Standard fee charged per consultation, in PKR. Must be non-negative.'],
  ['Available Days', 'Comma-separated weekdays the doctor is available (e.g., Mon,Tue,Wed,Thu,Fri).'],
  ['Available Time', 'Daily availability window (e.g., 09:00-17:00).'],
  ['Status', 'Active, On Leave, or Inactive.'],
  ['Profile Color', 'Preset color used for the avatar background.'],
]))

// ===== Section 9: Department Management =====
body.push(h1('9. Department Management'))
body.push(p('The Departments module organizes the hospital\'s clinical units. Each department can have a head doctor, a roster of doctors, associated patients, and assigned staff.'))
body.push(h2('9.1 The Department Grid'))
body.push(p('Departments are displayed as a responsive card grid (rather than a table). Each card shows the department name, description, head doctor, and three mini-statistics: number of doctors, number of patients, and number of staff. A search field filters departments by name.'))
body.push(h2('9.2 Adding a Department'))
body.push(numbered(1, 'Click "Add Department".'))
body.push(numbered(2, 'Enter a unique department name (minimum 2 characters). Duplicate names are rejected.'))
body.push(numbered(3, 'Optionally add a description and select a head doctor from the doctors list.'))
body.push(numbered(4, 'Click "Add Department" to save.'))
body.push(h2('9.3 Editing and Deleting'))
body.push(p('Edit a department via its card menu. Delete is blocked if the department has doctors assigned — reassign or remove them first. The seeded departments include Cardiology, Neurology, Orthopedics, Pediatrics, Dermatology, Gynecology, General Medicine, ENT, Surgery, and Emergency.'))
body.push(h2('9.4 Department Detail'))
body.push(p('Clicking a department card opens a detail view showing the head doctor information, the full roster of doctors in the department, and patient and staff counts. A Print button is available.'))

// ===== Section 10: Appointment Management =====
body.push(h1('10. Appointment Management'))
body.push(p('The Appointments module handles the complete lifecycle of a patient visit, from booking through completion or cancellation.'))
body.push(h2('10.1 The Appointment List'))
body.push(p('The table shows: Appointment (number and reason), Patient, Doctor, Date/Time, Department, Status, and Actions. Four statistic cards above the table summarize: Total Today, Pending, Confirmed, and Completed. Clicking a card filters the list by that status.'))
body.push(h2('10.2 Booking an Appointment'))
body.push(numbered(1, 'Click "Book Appointment".'))
body.push(numbered(2, 'Select a Patient (required) and a Doctor (required) from the dropdowns.'))
body.push(numbered(3, 'Optionally select a Department — if left blank, the doctor\'s department is used.'))
body.push(numbered(4, 'Choose a Date (defaults to today) and a Time slot from the available options (09:00 through 16:00 in 30-minute increments).'))
body.push(numbered(5, 'Enter a Reason and any Notes.'))
body.push(numbered(6, 'Set the initial Status (defaults to Pending).'))
body.push(numbered(7, 'Click "Book Appointment" to save.'))
body.push(h2('10.3 Appointment Statuses'))
body.push(tableTitle('Table 10-1: Appointment Statuses'))
body.push(makeTable(
  ['Status', 'Badge Color', 'Meaning'],
  [
    ['Pending', 'Amber', 'Appointment requested, awaiting confirmation.'],
    ['Confirmed', 'Blue', 'Appointment confirmed by staff.'],
    ['Completed', 'Green', 'Appointment has taken place and is finished.'],
    ['Cancelled', 'Red', 'Appointment was cancelled.'],
  ],
  [22, 18, 60]
))
body.push(h2('10.4 Updating Status'))
body.push(p('The Actions dropdown in each row offers context-aware status transitions: "Confirm" appears for Pending appointments; "Mark Completed" for Confirmed ones; "Cancel" for any non-terminal appointment. Selecting an option immediately updates the record.'))
body.push(h2('10.5 Validation Rules'))
body.push(bullet('Patient, doctor, date, and time are all required.'))
body.push(bullet('The date must be a valid calendar date.'))
body.push(bullet('Duplicate prevention: the system rejects a new appointment if the same doctor already has a non-cancelled appointment at the same date and time. An error toast explains the conflict.'))
body.push(h2('10.6 Appointment Detail and Print'))
body.push(p('Clicking a row opens a detail dialog showing the full appointment slip — hospital header, patient and doctor blocks, date/time, reason, notes, and a status timeline. A "Print Slip" button produces a printable document.'))
body.push(h2('10.7 Editing and Deleting'))
body.push(p('The Actions dropdown includes "Edit" (opens the booking form pre-filled) and "Delete" (with confirmation). Deleting an appointment permanently removes it from the record.'))

// ===== Section 11: Admission Management =====
body.push(h1('11. Admission Management'))
body.push(p('The Admissions module manages inpatient stays — from admission through transfer or discharge. Admissions are linked to beds; creating an admission automatically marks the chosen bed as occupied, and discharging frees it.'))
body.push(h2('11.1 The Admission List'))
body.push(p('The table shows: Admission (number and diagnosis), Patient, Doctor, Bed/Room, Admitted Date, Expected Discharge, Status, and Actions. Statistic cards summarize currently admitted, discharged today, total admissions, and available beds.'))
body.push(h2('11.2 Admitting a Patient'))
body.push(numbered(1, 'Click "Admit Patient".'))
body.push(numbered(2, 'Select the Patient, Doctor, and an available Bed (the bed dropdown lists only beds that are currently free).'))
body.push(numbered(3, 'Optionally select a Department, Admission Date (defaults to today), Expected Discharge date, Diagnosis, and Notes.'))
body.push(numbered(4, 'Click "Admit" to save. The system marks the bed as Occupied and updates the patient\'s status to Admitted.'))
body.push(callout('Warning', 'You cannot admit a patient to a bed that is already Occupied or under Maintenance. The system rejects the attempt with a clear error message.', 'warn'))
body.push(h2('11.3 Transferring a Patient'))
body.push(p('For an admitted patient, the Actions menu offers "Transfer Bed". A dialog lets you pick a new available bed; on confirmation the old bed is freed, the new bed is marked occupied, and the admission\'s bed assignment is updated.'))
body.push(h2('11.4 Discharging a Patient'))
body.push(p('The Actions menu offers "Discharge" for admitted patients. A confirmation dialog appears; on confirm, the system sets the actual discharge date to now, frees the bed (status returns to Available), and sets the patient\'s status to Discharged.'))
body.push(h2('11.5 Admission Statuses'))
body.push(tableTitle('Table 11-1: Admission Statuses'))
body.push(makeTable(
  ['Status', 'Badge Color', 'Meaning'],
  [
    ['Admitted', 'Blue', 'Patient is currently an inpatient.'],
    ['Discharged', 'Green', 'Patient has been formally discharged; bed freed.'],
    ['Transferred', 'Secondary', 'Patient moved to a different bed within the same admission.'],
  ],
  [22, 18, 60]
))

// ===== Section 12: Room and Bed Management =====
body.push(h1('12. Room and Bed Management'))
body.push(p('The Beds & Rooms module provides a visual map of every bed in the hospital, color-coded by status, plus tools to add rooms, edit room details, and change bed statuses.'))
body.push(h2('12.1 The Bed Map'))
body.push(p('Beds are grouped by room. Each room is shown as a card with its room number, type, floor, daily charge, and a count of occupied beds. Inside each room card, a responsive grid of bed tiles shows each bed\'s number and status. Tiles are color-coded:'))
body.push(tableTitle('Table 12-1: Bed Status Color Legend'))
body.push(makeTable(
  ['Status', 'Color', 'Meaning'],
  [
    ['Available', 'Emerald (green)', 'Bed is free and ready for a new patient.'],
    ['Occupied', 'Rose (red)', 'Bed is currently in use by an admitted patient; the patient name is shown.'],
    ['Reserved', 'Amber (yellow)', 'Bed is held for an expected admission.'],
    ['Maintenance', 'Grey (muted)', 'Bed is out of service for cleaning or repair.'],
  ],
  [22, 22, 56]
))
body.push(h2('12.2 Statistic Cards'))
body.push(p('Five cards at the top summarize: Total Beds, Available, Occupied, Reserved, and Maintenance — computed live from the bed list.'))
body.push(h2('12.3 Filters'))
body.push(p('A filter bar lets you narrow the bed map by Room Type (General Ward, Semi Private, Private Room, ICU, Emergency), Floor, and Bed Status. A reset button clears all filters.'))
body.push(h2('12.4 Changing a Bed Status'))
body.push(numbered(1, 'Click any bed tile. A dialog opens showing the current status (and the occupant, if any).'))
body.push(numbered(2, 'Choose a new status from the dropdown.'))
body.push(numbered(3, 'Click "Save" to update the bed via the API.'))
body.push(callout('Note', 'For occupied beds, the dialog shows the admitted patient and recommends using the Admissions module to discharge or transfer rather than manually clearing the bed status.', 'note'))
body.push(h2('12.5 Adding a Room'))
body.push(numbered(1, 'Click "Add Room".'))
body.push(numbered(2, 'Enter a unique Room Number, select the Room Type, enter the Floor, the Daily Charge, and the number of beds to create (Bed Count).'))
body.push(numbered(3, 'Click "Add Room". The room and its beds are created in one operation; bed numbers are auto-generated (B001, B002, etc.).'))
body.push(h2('12.6 Room Types and Default Charges'))
body.push(p('The seeded room types and their approximate daily charges (in PKR) are: General Ward (3,000), Semi Private (6,000), Private Room (12,000), ICU (25,000), and Emergency (8,000). These values are sample data and can be edited per room.'))
body.push(h2('12.7 Editing and Deleting Rooms'))
body.push(p('Each room card has edit and delete controls. Deleting a room is blocked if any of its beds are occupied — free or reassign those beds first. Deleting a room also deletes all its beds.'))

// ===== Section 13: Pharmacy Management =====
body.push(h1('13. Pharmacy Management'))
body.push(p('The Pharmacy module manages the medicine inventory and supplier records. It includes automatic low-stock and expiry alerts.'))
body.push(h2('13.1 Pharmacy Tabs'))
body.push(p('The module has two tabs: Medicines (the inventory table) and Suppliers (a card grid of supplier records).'))
body.push(h2('13.2 The Medicines Table'))
body.push(p('Columns: Medicine (name, generic name, medicine number), Category, Manufacturer, Batch, Expiry (with a status pill), Stock (quantity with min-stock, color-coded), Sale Price, and Actions. Search matches name, generic name, medicine number, and manufacturer.'))
body.push(h2('13.3 Stock and Expiry Indicators'))
body.push(tableTitle('Table 13-1: Medicine Status Indicators'))
body.push(makeTable(
  ['Indicator', 'States', 'Color', 'Rule'],
  [
    ['Stock', 'OK', 'Green', 'Quantity is above the minimum stock level.'],
    ['Stock', 'Low', 'Amber', 'Quantity is at or below the minimum stock level.'],
    ['Stock', 'Out', 'Red', 'Quantity is zero.'],
    ['Expiry', 'OK', 'Muted', 'Expires in more than 90 days.'],
    ['Expiry', 'Soon', 'Amber', 'Expires within 90 days.'],
    ['Expiry', 'Expired', 'Red', 'Expiry date has passed.'],
  ],
  [16, 16, 16, 52]
))
body.push(h2('13.4 Filters'))
body.push(p('Three filter dropdowns refine the medicines list: Category, Stock status (All/Low/Out/OK), and Expiry status (All/Expired/Soon/OK). These combine with the search field.'))
body.push(h2('13.5 Adding a Medicine'))
body.push(numbered(1, 'Click "Add Medicine".'))
body.push(numbered(2, 'Complete the form (see Table 13-2). Name is required; prices and quantities must be non-negative.'))
body.push(numbered(3, 'Click "Add Medicine" to save. A unique Medicine ID (MED-0001, etc.) is assigned.'))
body.push(h2('13.6 Editing and Deleting'))
body.push(p('Use the pencil and trash icons in the Actions column. Deleting a medicine permanently removes it from inventory.'))
body.push(h2('13.7 Managing Stock Correctly'))
body.push(p('To maintain accurate inventory: review the low-stock and expiry alerts on the dashboard and at the top of the Pharmacy module; update the Quantity field whenever stock is received or dispensed; set a sensible Minimum Stock threshold so alerts trigger in time to reorder; and remove or quarantine expired medicines promptly.'))
body.push(h2('13.8 Suppliers'))
body.push(p('The Suppliers tab lists supplier records as cards (name, phone, email, address, and a count of medicines supplied). Click "Add Supplier" to create a new supplier record (name is required; phone, email, and address are optional).'))
body.push(h2('13.9 Medicine Form Fields'))
body.push(tableTitle('Table 13-2: Medicine Form Fields'))
body.push(fieldRef([
  ['Name *', 'Brand/product name of the medicine. Required.'],
  ['Generic Name', 'Active ingredient(s) (e.g., Paracetamol).'],
  ['Category', 'Therapeutic class: Analgesic, Antibiotic, NSAID, PPI, Antidiabetic, Beta Blocker, Statin, Bronchodilator, Syrup, Diuretic, Antimigraine, Anxiolytic, or General.'],
  ['Manufacturer', 'Producing company (e.g., GSK, Pfizer).'],
  ['Batch Number', 'Manufacturing batch identifier.'],
  ['Expiry Date', 'Medicine expiry date. Drives the expiry status indicator.'],
  ['Purchase Price', 'Cost price per unit, in PKR. Must be non-negative.'],
  ['Sale Price', 'Retail sale price per unit, in PKR. Must be non-negative.'],
  ['Quantity', 'Current units in stock. Must be non-negative.'],
  ['Minimum Stock', 'Threshold below which the low-stock alert triggers. Defaults to 10.'],
  ['Supplier', 'The supplier of this medicine (optional).'],
]))

// ===== Section 14: Laboratory Management =====
body.push(h1('14. Laboratory Management'))
body.push(p('The Laboratory module tracks diagnostic tests from request through result entry and printable report generation.'))
body.push(h2('14.1 The Lab Tests Table'))
body.push(p('Columns: Test (name and test number), Patient, Doctor, Date, Cost, Status, and Actions. Statistic cards summarize: Total Tests, Pending, In Progress, Completed, and Lab Revenue (the sum of costs for completed tests).'))
body.push(h2('14.2 Test Statuses'))
body.push(tableTitle('Table 14-1: Lab Test Statuses'))
body.push(makeTable(
  ['Status', 'Badge Color', 'Meaning'],
  [
    ['Pending', 'Amber', 'Test requested, not yet started.'],
    ['In Progress', 'Amber', 'Sample is being processed.'],
    ['Completed', 'Green', 'Result available; report printable.'],
  ],
  [24, 18, 58]
))
body.push(h2('14.3 Adding a Lab Test'))
body.push(numbered(1, 'Click "Add Lab Test".'))
body.push(numbered(2, 'Choose a Test Name — a datalist of 15 common tests is offered (CBC, Blood Glucose Fasting, Lipid Profile, LFT, Renal Function Test, Thyroid Profile, HbA1c, Urine Routine, COVID-19 PCR, Dengue NS1, Chest X-Ray, ECG, Blood Grouping, ESR, Platelet Count), or type a custom name.'))
body.push(numbered(3, 'Select the Patient (required) and optionally the requesting Doctor.'))
body.push(numbered(4, 'Set the Date (defaults to today), Cost, Reference Range, and Notes. Status defaults to Pending.'))
body.push(numbered(5, 'Click "Add Lab Test" to save. A unique Test ID (LAB-0001, etc.) is assigned.'))
body.push(h2('14.4 Entering Results'))
body.push(numbered(1, 'For a Pending or In Progress test, click "Enter Result" in the Actions column.'))
body.push(numbered(2, 'Set the Status to In Progress or Completed.'))
body.push(numbered(3, 'Type the Result text, the Reference Range (if not already set), and any Notes.'))
body.push(numbered(4, 'Click "Save" to persist the update.'))
body.push(h2('14.5 Viewing and Printing Reports'))
body.push(p('For completed tests, a Print icon appears in the Actions column. Clicking it opens a printable lab report containing the hospital header, patient information, test details, result, reference range, notes, and a pathologist signature line. Use the browser\'s print dialog to print or save the report as a PDF.'))
body.push(h2('14.6 Lab Test Form Fields'))
body.push(tableTitle('Table 14-2: Lab Test Form Fields'))
body.push(fieldRef([
  ['Test Name *', 'Name of the diagnostic test. A datalist of common tests is offered; custom names are accepted.'],
  ['Patient *', 'The patient the test was ordered for.'],
  ['Doctor', 'The requesting doctor (optional).'],
  ['Date', 'Date the test was requested. Defaults to today.'],
  ['Cost', 'Cost of the test, in PKR.'],
  ['Reference Range', 'Normal range for interpreting the result (e.g., 4.0–11.0 x10^9/L).'],
  ['Notes', 'Free-text remarks.'],
  ['Status', 'Pending, In Progress, or Completed.'],
  ['Result', 'The test outcome, entered when the test is processed.'],
]))

// ===== Section 15: Billing and Invoice Management =====
body.push(h1('15. Billing and Invoice Management'))
body.push(p('The Billing module creates and manages patient invoices. It supports multiple line items per invoice, automatic subtotal/total/balance calculation, payment recording, and a printable professional invoice.'))
body.push(h2('15.1 The Invoices Table'))
body.push(p('Columns: Invoice (number and date), Patient, Doctor, Total, Paid, Balance, Payment Status, and Actions. Statistic cards summarize: Total Invoices, Total Revenue, Total Collected, and Outstanding. Clicking the Outstanding card filters to pending invoices.'))
body.push(h2('15.2 Payment Statuses'))
body.push(tableTitle('Table 15-1: Invoice Payment Statuses'))
body.push(makeTable(
  ['Status', 'Badge Color', 'Condition'],
  [
    ['Paid', 'Green', 'Paid amount equals or exceeds the total.'],
    ['Partially Paid', 'Amber', 'Paid amount is greater than zero but less than the total.'],
    ['Pending', 'Red', 'No amount has been paid yet.'],
  ],
  [24, 18, 58]
))
body.push(h2('15.3 Creating an Invoice'))
body.push(numbered(1, 'Click "Create Invoice".'))
body.push(numbered(2, 'Select the Patient (required) and optionally the Doctor.'))
body.push(numbered(3, 'Set the Invoice Date (defaults to today).'))
body.push(numbered(4, 'Add line items: for each item enter a Description, select a Category (Consultation, Laboratory, Medicines, Room Charges, Bed Charges, or Other), enter Quantity and Unit Price. Click "Add Item" to add more rows; use the remove button to delete a row. The line total updates automatically.'))
body.push(numbered(5, 'Enter a Discount and Tax (both optional, default 0), and the Paid Amount.'))
body.push(numbered(6, 'A live summary panel shows the computed Subtotal, Total (subtotal − discount + tax), Balance (total − paid), and a preview of the payment status badge.'))
body.push(numbered(7, 'Optionally add Notes.'))
body.push(numbered(8, 'Click "Create Invoice" to save. A unique Invoice Number (INV-0001, etc.) is assigned and the payment status is set automatically from the paid amount.'))
body.push(h2('15.4 Automatic Calculations'))
body.push(p('The system computes three values automatically so users never calculate them by hand:'))
body.push(bullet('Subtotal = sum of (quantity × unit price) across all line items.'))
body.push(bullet('Total = Subtotal − Discount + Tax.'))
body.push(bullet('Balance = Total − Paid Amount. The payment status is derived: Paid if balance ≤ 0; Partially Paid if 0 < paid < total; Pending if paid = 0.'))
body.push(h2('15.5 Recording a Payment'))
body.push(numbered(1, 'Click "Record Payment" in the Actions column of an invoice.'))
body.push(numbered(2, 'Choose the mode: "Add to existing" (adds the entered amount to the current paid total) or "Set absolute" (sets the paid amount to the entered value).'))
body.push(numbered(3, 'The dialog shows the current paid amount, the outstanding balance, and a preview of the projected paid and remaining balance.'))
body.push(numbered(4, 'Click "Save" to apply the payment. The payment status updates automatically.'))
body.push(h2('15.6 The Printable Invoice'))
body.push(p('Clicking an invoice row opens a detail view that renders a professional printable invoice. It contains: the CarePlus hospital header (name, address, phone); the invoice meta (invoice number, date); the "Billed To" patient block; the attending doctor; an itemized table (description, category, quantity, unit price, amount); a totals block (subtotal, discount, tax, total, paid, balance); the payment status; any notes; a "Thank you" footer; and a signature line. Click "Print" to send it to the browser print dialog, from which you can print or save as PDF.'))
body.push(h2('15.7 Editing and Deleting Invoices'))
body.push(p('Use the pencil icon to edit an invoice (the full line-items editor reopens). Use the trash icon to delete an invoice; deletion also removes all its line items. A confirmation dialog guards the delete action.'))

// ===== Section 16: Staff Management =====
body.push(h1('16. Staff Management'))
body.push(p('The Staff module maintains records of all non-doctor hospital employees. It supports CRUD operations, search, and filtering by role, department, and status.'))
body.push(h2('16.1 The Staff Table'))
body.push(p('Columns: Staff (avatar, name, staff number), Role (badge), Department, Contact (phone, email), Joining Date, Salary, Status, and Actions. Statistic cards summarize: Total Staff, Active, On Leave, and Total Payroll (sum of all salaries).'))
body.push(h2('16.2 Staff Roles'))
body.push(p('The following staff roles are supported: Nurse, Receptionist, Pharmacist, Lab Technician, Accountant, Admin, Security, and Other. The role appears as a colored badge in the table.'))
body.push(h2('16.3 Adding a Staff Member'))
body.push(numbered(1, 'Click "Add Staff".'))
body.push(numbered(2, 'Fill in the form (see Table 16-1). Name is required (minimum 3 characters); salary must be non-negative.'))
body.push(numbered(3, 'Optionally pick an avatar color from the preset palette.'))
body.push(numbered(4, 'Click "Add Staff" to save. A unique Staff ID (STF-0001, etc.) is assigned.'))
body.push(h2('16.4 Editing and Deleting'))
body.push(p('Use the pencil and trash icons in the Actions column. Deleting a staff record permanently removes it.'))
body.push(h2('16.5 Staff Form Fields'))
body.push(tableTitle('Table 16-1: Staff Form Fields'))
body.push(fieldRef([
  ['Name *', 'Staff member\'s full name. Minimum 3 characters. Required.'],
  ['Role', 'Job category: Nurse, Receptionist, Pharmacist, Lab Technician, Accountant, Admin, Security, or Other.'],
  ['Department', 'Department the staff member is assigned to (optional).'],
  ['Phone / Email', 'Contact details.'],
  ['Address', 'Residential address.'],
  ['Joining Date', 'Date the staff member joined the organization. Defaults to today.'],
  ['Salary', 'Monthly salary, in PKR. Must be non-negative.'],
  ['Status', 'Active, On Leave, or Inactive.'],
  ['Avatar Color', 'Preset color used for the avatar background.'],
]))

// ===== Section 17: Reports =====
body.push(h1('17. Reports'))
body.push(p('The Reports module generates aggregated, filterable reports across all major data areas. Each report can be filtered by date range, printed, and exported to CSV.'))
body.push(h2('17.1 Report Types'))
body.push(p('Nine report types are available, selectable from a card grid at the top of the module:'))
body.push(tableTitle('Table 17-1: Available Reports'))
body.push(makeTable(
  ['Report', 'What It Contains', 'Key Summary Metrics'],
  [
    ['Overview', 'Cross-module snapshot for the selected period.', 'Patients, doctors, staff, appointments, admissions, labs, revenue, bed occupancy.'],
    ['Patient', 'Patients registered in the period, with department and record counts.', 'Total, active, admitted counts.'],
    ['Appointment', 'Appointments in the period, with patient, doctor, department.', 'Total, completed, cancelled, pending, confirmed.'],
    ['Revenue', 'Invoices in the period with subtotal, discount, total, paid, balance.', 'Total invoices, total revenue, collected, outstanding.'],
    ['Pharmacy', 'Full medicine inventory with stock value and expiry status.', 'Total medicines, low stock, expired, expiring soon, stock value.'],
    ['Laboratory', 'Lab tests in the period with patient, doctor, cost.', 'Total, completed, in progress, pending, revenue.'],
    ['Admission', 'Admissions in the period with bed/room and diagnosis.', 'Total, admitted, discharged, transferred.'],
    ['Bed Occupancy', 'All beds with room and status.', 'Total, available, occupied, reserved, maintenance, occupancy rate.'],
    ['Doctor', 'All doctors with specialization, fee, and appointment/admission counts.', 'Total, active.'],
  ],
  [18, 46, 36]
))
body.push(h2('17.2 Using the Date Range Filter'))
body.push(p('At the top of the module, two date inputs ("From" and "To") define the reporting period. The default range is the last 30 days. Changing the dates and selecting a report type re-runs the query for that period. The Overview, Patient, Appointment, Revenue, Laboratory, and Admission reports honor the date range; Pharmacy, Bed Occupancy, and Doctor reports reflect current state and are not date-bound.'))
body.push(h2('17.3 Printing a Report'))
body.push(p('Click the "Print" button. The module chrome (filters, selectors, buttons) is hidden via print styles, and only the report summary and table are sent to the browser print dialog. From there you can print to paper or save as PDF.'))
body.push(h2('17.4 Exporting to CSV'))
body.push(p('Click the "Export CSV" button. The current report\'s rows are serialized to comma-separated values and downloaded as a file named <report-type>-report.csv (for example, revenue-report.csv). The file can be opened in Microsoft Excel, Google Sheets, or any text editor.'))

// ===== Section 18: Notifications =====
body.push(h1('18. Notifications'))
body.push(p('The notification system surfaces operational alerts to the user via the bell icon in the top bar.'))
body.push(h2('18.1 The Notification Bell'))
body.push(p('The bell icon displays a red numeric badge showing the count of unread notifications. Clicking the bell opens a popover listing all notifications, most recent first. Unread items are highlighted with a subtle background tint and a small dot.'))
body.push(h2('18.2 Notification Types'))
body.push(tableTitle('Table 18-1: Notification Types'))
body.push(makeTable(
  ['Type', 'Icon Color', 'Examples'],
  [
    ['Info', 'Blue', 'Upcoming appointments, pending lab reports, bed availability.'],
    ['Warning', 'Amber', 'Low medicine stock, medicines expiring soon.'],
    ['Danger', 'Red', 'Expired medicines, pending invoice balances.'],
    ['Success', 'Green', 'Beds available, completed operations.'],
  ],
  [18, 18, 64]
))
body.push(h2('18.3 Reading and Dismissing'))
body.push(p('Clicking an unread notification marks it as read and removes the dot. The "Mark all read" button at the top of the popover clears all unread items at once. The badge count updates immediately. Notifications also refresh automatically every 60 seconds while the application is open.'))

// ===== Section 19: User Roles and Permissions =====
body.push(h1('19. User Roles and Permissions'))
body.push(p('The system implements role-based access control. Seven roles are defined. The sidebar filters its menu according to the logged-in user\'s role, so each user sees only the modules they are authorized to use.'))
body.push(tableTitle('Table 19-1: Role-to-Module Permission Matrix'))
body.push(makeTable(
  ['Role', 'Accessible Modules', 'Main Responsibilities'],
  [
    ['Administrator', 'All modules', 'Full system configuration, user oversight, and management of all records.'],
    ['Doctor', 'Dashboard, Patients, Appointments, Laboratory, Admissions, Departments', 'Review patient records, manage appointments, request and review lab tests, oversee admissions.'],
    ['Receptionist', 'Dashboard, Patients, Appointments, Admissions, Beds & Rooms, Billing, Departments', 'Register patients, book appointments, handle admissions and billing, manage bed allocation.'],
    ['Nurse', 'Dashboard, Patients, Admissions, Beds & Rooms, Appointments, Laboratory', 'Support admissions and bed management, assist with appointments, track lab tests.'],
    ['Pharmacist', 'Dashboard, Pharmacy', 'Manage medicine inventory, suppliers, stock, and expiry.'],
    ['Lab Technician', 'Dashboard, Laboratory', 'Process lab tests and enter results.'],
    ['Accountant', 'Dashboard, Billing, Reports, Patients', 'Manage invoices and payments, generate financial reports.'],
  ],
  [16, 40, 44]
))
body.push(h2('19.1 Who Does What'))
body.push(bullet('The Administrator configures the hospital profile, manages users, and oversees all operations.'))
body.push(bullet('The Receptionist is the front-desk operator: they register patients, book appointments, admit and discharge patients, and create invoices.'))
body.push(bullet('The Doctor focuses on clinical care: reviewing patients, managing appointments, and interpreting lab results.'))
body.push(bullet('The Nurse supports ward operations: bed management, admissions, and patient monitoring.'))
body.push(bullet('The Pharmacist owns the medicine inventory and supplier relationships.'))
body.push(bullet('The Lab Technician processes test requests and publishes results.'))
body.push(bullet('The Accountant owns billing, payments, and financial reporting.'))

// ===== Section 20: Settings =====
body.push(h1('20. Settings'))
body.push(p('The Settings module configures hospital-wide preferences and displays the current user\'s account information. It has two tabs: Hospital Profile and User Account.'))
body.push(h2('20.1 Hospital Profile'))
body.push(p('This form controls the hospital-wide configuration stored in the database. Changes here affect the footer text, invoice headers, and other branded surfaces.'))
body.push(tableTitle('Table 20-1: Hospital Profile Settings'))
body.push(fieldRef([
  ['Hospital Name', 'The name displayed in the footer and on printed documents (default: CarePlus Medical Center).'],
  ['Address', 'The hospital\'s physical address.'],
  ['Phone', 'Primary contact phone number.'],
  ['Email', 'Primary contact email address.'],
  ['Working Hours', 'Free-text description of operating hours (e.g., 24/7 Emergency · OPD 09:00–21:00).'],
  ['Currency', 'The currency code used across the system. Defaults to PKR; USD, EUR, and GBP are also available.'],
  ['Tax Rate', 'Default tax rate applied to invoices. Defaults to 0.'],
  ['Logo Text', 'A 2–3 character abbreviation used as the logo badge (default: CP).'],
]))
body.push(p('A live preview card above the form shows how the hospital header will appear with the current values. Click "Save" to persist changes; click "Reset" to discard unsaved edits and reload the stored values.'))
body.push(h2('20.2 User Account'))
body.push(p('This tab displays the currently logged-in user\'s profile: avatar, name, email, and role badge, plus a read-only information grid and three summary cards (User ID, Role, Account Status). A "Change Password" form is present; in the current demo build it displays an informational notice that password changes are disabled in demo mode.'))

// ===== Section 21: Search, Filter and Pagination =====
body.push(h1('21. Search, Filter and Pagination'))
body.push(p('Every major list view in the system provides consistent tools for finding and navigating records.'))
body.push(h2('21.1 Search'))
body.push(p('Each list has a search field (top-left of the table). Typing a term filters the list in real time against the fields most relevant to that module. For example:'))
body.push(bullet('Patients: searches name, patient number, phone, and CNIC.'))
body.push(bullet('Doctors: searches name, doctor number, phone, and specialization.'))
body.push(bullet('Appointments: searches appointment number, reason, and patient name/number.'))
body.push(bullet('Medicines: searches name, generic name, medicine number, and manufacturer.'))
body.push(bullet('Invoices: searches invoice number and patient name/number.'))
body.push(h2('21.2 Filters'))
body.push(p('Dropdown filters appear next to the search field. They are module-specific: Patients filter by status, gender, and department; Doctors by status and department; Appointments by status, doctor, department, and date; Medicines by category, stock status, and expiry status; Invoices by payment status; Staff by role, department, and status. Multiple filters combine with each other and with the search term.'))
body.push(h2('21.3 Clearing Filters'))
body.push(p('To clear filters, set each dropdown back to its "All" option and empty the search field. Some modules provide a "Reset" button that clears all filters at once.'))
body.push(h2('21.4 Pagination'))
body.push(p('Below each table, a pagination bar shows the range of records displayed (e.g., "Showing 1–10 of 48") and the current page out of the total. Use the four navigation buttons (first, previous, next, last) to move between pages. A page-size selector lets you choose 10, 20, 50, or 100 records per page.'))

// ===== Section 22: Printing and Documents =====
body.push(h1('22. Printing and Documents'))
body.push(p('Several modules produce printable documents. In all cases, clicking Print opens the browser\'s native print dialog, from which you can send the document to a physical printer or save it as a PDF. The application\'s navigation chrome (sidebar, top bar, buttons) is automatically hidden during printing so only the document content appears.'))
body.push(h2('22.1 Printable Documents'))
body.push(tableTitle('Table 22-1: Printable Documents'))
body.push(makeTable(
  ['Document', 'Where to Find It', 'Contents'],
  [
    ['Patient Profile', 'Patients → open a patient → "Print Profile"', 'Personal, medical, and visit history.'],
    ['Appointment Slip', 'Appointments → open a row → "Print Slip"', 'Hospital header, patient, doctor, date/time, reason, status.'],
    ['Lab Report', 'Laboratory → completed test → Print icon', 'Hospital header, patient, test details, result, reference range, signature line.'],
    ['Invoice', 'Billing → open an invoice → "Print"', 'Hospital header, billed-to, itemized table, totals, payment status, signature line.'],
    ['Doctor Profile', 'Doctors → open a doctor → "Print"', 'Doctor details, schedule, earnings summary.'],
    ['Reports', 'Reports → "Print"', 'The currently selected report table and summary.'],
  ],
  [22, 38, 40]
))
body.push(h2('22.2 Printing Procedure'))
body.push(numbered(1, 'Open the record you want to print.'))
body.push(numbered(2, 'Click the Print button.'))
body.push(numbered(3, 'The browser print preview opens showing only the document.'))
body.push(numbered(4, 'Choose your printer (or "Save as PDF") and confirm.'))
body.push(callout('Tip', 'For the cleanest printed output, use the browser\'s print options to set margins to "Default" and disable headers and footers.', 'tip'))

// ===== Section 23: Common Workflows =====
body.push(h1('23. Common Workflows'))
body.push(p('This section walks through the most frequent end-to-end tasks in the system.'))
body.push(h2('23.1 Register a New Patient'))
body.push(numbered(1, 'Open the Patients module from the sidebar.'))
body.push(numbered(2, 'Click "Add Patient".'))
body.push(numbered(3, 'Enter the required information (Full Name is mandatory; CNIC must be unique).'))
body.push(numbered(4, 'Click "Add Patient" to save. The new patient appears at the top of the list.'))
body.push(numbered(5, 'Click the patient row to open the full profile and verify the details.'))
body.push(h2('23.2 Book an Appointment'))
body.push(numbered(1, 'Open the Appointments module.'))
body.push(numbered(2, 'Click "Book Appointment".'))
body.push(numbered(3, 'Select the patient and the doctor.'))
body.push(numbered(4, 'Choose a date and an available time slot.'))
body.push(numbered(5, 'Enter a reason and click "Book Appointment". The appointment appears in the list with status "Pending".'))
body.push(numbered(6, 'Use the Actions menu to "Confirm" the appointment when ready.'))
body.push(h2('23.3 Admit a Patient'))
body.push(numbered(1, 'Open the Admissions module.'))
body.push(numbered(2, 'Click "Admit Patient".'))
body.push(numbered(3, 'Select the patient, the attending doctor, and an available bed.'))
body.push(numbered(4, 'Enter the diagnosis and any notes.'))
body.push(numbered(5, 'Click "Admit". The bed is marked occupied and the patient\'s status becomes "Admitted".'))
body.push(numbered(6, 'When the patient leaves, use "Discharge" to free the bed and set the discharge date.'))
body.push(h2('23.4 Create and Collect an Invoice'))
body.push(numbered(1, 'Open the Billing module.'))
body.push(numbered(2, 'Click "Create Invoice".'))
body.push(numbered(3, 'Select the patient and add one or more line items (description, category, quantity, unit price).'))
body.push(numbered(4, 'Enter any discount and the amount paid so far.'))
body.push(numbered(5, 'Click "Create Invoice". The payment status is set automatically.'))
body.push(numbered(6, 'To record a later payment, use "Record Payment" on the invoice row.'))
body.push(numbered(7, 'Click the invoice row and "Print" to produce a printable invoice.'))
body.push(h2('23.5 Process a Lab Test'))
body.push(numbered(1, 'Open the Laboratory module.'))
body.push(numbered(2, 'Click "Add Lab Test", select the test name and patient, and save. The test starts as "Pending".'))
body.push(numbered(3, 'When processing begins, click "Enter Result" and set the status to "In Progress".'))
body.push(numbered(4, 'When the result is ready, click "Enter Result" again, set the status to "Completed", type the result, and save.'))
body.push(numbered(5, 'Click the Print icon to produce the printable lab report.'))
body.push(h2('23.6 Restock a Medicine'))
body.push(numbered(1, 'Open the Pharmacy module.'))
body.push(numbered(2, 'Find the medicine using search or the low-stock filter.'))
body.push(numbered(3, 'Click the pencil icon to edit.'))
body.push(numbered(4, 'Update the Quantity field to the new stock level.'))
body.push(numbered(5, 'Click "Save". The stock status indicator updates immediately.'))

// ===== Section 24: Troubleshooting =====
body.push(h1('24. Troubleshooting'))
body.push(p('This section covers common issues and their resolutions.'))
body.push(h2('24.1 Login Problems'))
body.push(tableTitle('Table 24-1: Login Troubleshooting'))
body.push(makeTable(
  ['Problem', 'Possible Cause', 'Solution'],
  [
    ['"Invalid credentials" error', 'Wrong email or password.', 'Use password123 for all demo accounts; check the email spelling.'],
    ['Page does not load', 'Development server is not running.', 'Run bun run dev and confirm port 3000 is active.'],
    ['Sidebar is empty after login', 'Browser localStorage was cleared mid-session.', 'Refresh the page; if it persists, log out and back in.'],
  ],
  [28, 32, 40]
))
body.push(h2('24.2 Form Validation Errors'))
body.push(tableTitle('Table 24-2: Validation Troubleshooting'))
body.push(makeTable(
  ['Problem', 'Possible Cause', 'Solution'],
  [
    ['"Full name must be at least 3 characters"', 'Name field too short.', 'Enter the complete name.'],
    ['"A patient with this CNIC already exists"', 'Duplicate CNIC entered.', 'Verify the CNIC; each patient must have a unique CNIC.'],
    ['"This doctor already has an appointment at the selected date and time"', 'Double-booking attempted.', 'Choose a different time slot or a different doctor.'],
    ['"Quantity cannot be negative" / "Prices cannot be negative"', 'A numeric field was set below zero.', 'Enter zero or a positive value.'],
    ['"Selected bed is already occupied"', 'Admission attempted to an occupied bed.', 'Pick a bed with status "Available".'],
  ],
  [32, 30, 38]
))
body.push(h2('24.3 Deletion Blocked'))
body.push(p('If the system refuses to delete a record, it is because dependent records exist. For example, a patient with appointments, admissions, or invoices cannot be deleted; a doctor with appointments or admissions cannot be deleted; a department with doctors cannot be deleted; a room with occupied beds cannot be deleted. The error message reports the dependent counts. Remove or reassign the dependent records first.'))
body.push(h2('24.4 Server Startup Errors'))
body.push(tableTitle('Table 24-3: Server Startup Troubleshooting'))
body.push(makeTable(
  ['Problem', 'Possible Cause', 'Solution'],
  [
    ['Port 3000 already in use', 'Another process is using the port.', 'Stop the other process or restart the development server.'],
    ['Prisma database errors', 'Schema out of sync with the database file.', 'Run bun run db:push, then bun run db:seed.'],
    ['Module not found errors', 'Dependencies not installed.', 'Run bun install (or npm install).'],
  ],
  [28, 32, 40]
))
body.push(h2('24.5 Page Shows "Loading…" Indefinitely'))
body.push(p('If a module shows loading skeletons that never resolve, the most likely cause is a backend error. Open the browser developer tools network tab and check the relevant API request. Common fixes: ensure the server is running, ensure the database is seeded, and run bun run lint to check for code errors.'))

// ===== Section 25: Frequently Asked Questions =====
body.push(h1('25. Frequently Asked Questions'))
body.push(h2('25.1 Frequently Asked Questions'))
body.push(pRich([{ text: 'Q1. How do I add a patient?', bold: true, color: c(P.accent) }]))
body.push(p('Open the Patients module, click "Add Patient", fill in the form (Full Name is required), and click "Add Patient".'))
body.push(pRich([{ text: 'Q2. How do I edit a doctor?', bold: true, color: c(P.accent) }]))
body.push(p('Open the Doctors module, find the doctor, click the pencil icon in the Actions column, modify the fields, and click "Save Changes".'))
body.push(pRich([{ text: 'Q3. How do I cancel an appointment?', bold: true, color: c(P.accent) }]))
body.push(p('Open the Appointments module, find the appointment, open the Actions dropdown, and choose "Cancel". The status changes to Cancelled.'))
body.push(pRich([{ text: 'Q4. How do I discharge a patient?', bold: true, color: c(P.accent) }]))
body.push(p('Open the Admissions module, find the admitted patient, open the Actions dropdown, and choose "Discharge". Confirm in the dialog. The bed is freed and the patient\'s status becomes Discharged.'))
body.push(pRich([{ text: 'Q5. How do I add medicine?', bold: true, color: c(P.accent) }]))
body.push(p('Open the Pharmacy module, click "Add Medicine", fill in the details, and click "Add Medicine". The medicine appears in the inventory with an auto-generated Medicine ID.'))
body.push(pRich([{ text: 'Q6. How do I generate an invoice?', bold: true, color: c(P.accent) }]))
body.push(p('Open the Billing module, click "Create Invoice", select the patient, add line items, enter any discount and paid amount, and click "Create Invoice". The system auto-calculates the totals and payment status.'))
body.push(pRich([{ text: 'Q7. How do I print a report?', bold: true, color: c(P.accent) }]))
body.push(p('Open the Reports module, select the report type, set the date range if applicable, and click "Print". Use the browser print dialog to print or save as PDF.'))
body.push(pRich([{ text: 'Q8. How do I export data to CSV?', bold: true, color: c(P.accent) }]))
body.push(p('In the Reports module, select a report type and click "Export CSV". The current report rows download as a .csv file.'))
body.push(pRich([{ text: 'Q9. How do I log out?', bold: true, color: c(P.accent) }]))
body.push(p('Click your avatar in the top-right corner and choose "Logout" from the dropdown menu.'))
body.push(pRich([{ text: 'Q10. How do I switch roles to test permissions?', bold: true, color: c(P.accent) }]))
body.push(p('Log out, then on the login screen click one of the quick-demo account buttons to sign in as a different role. Each role sees a different set of sidebar modules.'))
body.push(pRich([{ text: 'Q11. Can I change the hospital name and currency?', bold: true, color: c(P.accent) }]))
body.push(p('Yes. Open the Settings module, edit the Hospital Profile fields, and click "Save". The footer and printed documents will reflect the new values.'))
body.push(pRich([{ text: 'Q12. Why can I not see the Pharmacy module?', bold: true, color: c(P.accent) }]))
body.push(p('Your role does not include Pharmacy access. Only Administrators and Pharmacists can see the Pharmacy module. Log in as admin@careplus.pk or pharmacy@careplus.pk to access it.'))

// ===== Section 26: Best Practices =====
body.push(h1('26. Best Practices'))
body.push(h2('26.1 Data Quality'))
body.push(bullet('Always verify patient information before saving — especially the CNIC, phone, and date of birth, since these are used for identification and search.'))
body.push(bullet('Avoid duplicate records. The system prevents duplicate CNICs and duplicate doctor+date+time appointments, but duplicate names are possible — search before creating.'))
body.push(bullet('Keep medical history and allergy fields up to date; clinicians rely on them.'))
body.push(h2('26.2 Operational Discipline'))
body.push(bullet('Confirm appointments as soon as the patient or doctor confirms, so the dashboard reflects an accurate pending count.'))
body.push(bullet('Discharge patients promptly when they leave, so beds return to Available status for the next admission.'))
body.push(bullet('Update medicine stock immediately after receiving or dispensing stock, and set sensible minimum-stock levels so alerts trigger in time to reorder.'))
body.push(bullet('Review pending invoices regularly and follow up on outstanding balances.'))
body.push(h2('26.3 Security Hygiene'))
body.push(bullet('Assign each staff member the narrowest role that lets them do their job.'))
body.push(bullet('Do not share login credentials; each user should have their own account.'))
body.push(bullet('Log out from shared or public computers.'))
body.push(bullet('Keep regular backups of the database file.'))

// ===== Section 27: Security and Privacy Notes =====
body.push(h1('27. Security and Privacy Notes'))
body.push(h2('27.1 Implemented Security Measures'))
body.push(p('The current build implements the following security measures:'))
body.push(bullet('Passwords are stored only as bcrypt hashes — plain-text passwords are never persisted.'))
body.push(bullet('Role-based access control restricts each user to their authorized modules.'))
body.push(bullet('Form validation on both client and server prevents invalid, duplicate, or nonsensical data.'))
body.push(bullet('Deletion guards prevent removing records that would orphan dependent data.'))
body.push(h2('27.2 Operational Recommendations'))
body.push(bullet('Do not share login credentials. Each staff member should use their own account.'))
body.push(bullet('Use strong passwords. The demo accounts use a shared password for convenience only; production accounts must not.'))
body.push(bullet('Limit access according to role — do not give Administrator credentials to staff who only need a single module.'))
body.push(bullet('Protect patient information. Do not export or print records unnecessarily, and store printed documents securely.'))
body.push(bullet('Log out on shared computers when you step away.'))
body.push(bullet('Maintain regular database backups.'))
body.push(h2('27.3 Scope Statement'))
body.push(p('The security capabilities described above represent the full extent of what is implemented in this project. The system\'s authentication is demo-grade (session held in the browser). The system has not been audited for, and does not claim compliance with, any specific healthcare data protection regulation. Before deploying with real patient data, a production-grade security review and hardening engagement is required, including server-side session enforcement, transport encryption, access logging, and a formal compliance assessment appropriate to your jurisdiction.'))

// ===== Section 28: Appendix =====
body.push(h1('28. Appendix'))
body.push(h2('28.1 Terminology'))
body.push(tableTitle('Table 28-1: Key Terms'))
body.push(makeTable(
  ['Term', 'Definition'],
  [
    ['CNIC', 'Computerized National Identity Card — the national ID number used to uniquely identify patients.'],
    ['CRUD', 'Create, Read, Update, Delete — the four basic record operations.'],
    ['HMS', 'Hospital Management System.'],
    ['ICU', 'Intensive Care Unit — a room type for critically ill patients.'],
    ['OPD', 'Outpatient Department.'],
    ['PKR', 'Pakistani Rupee — the default currency.'],
    ['Bed Status', 'The current state of a bed: Available, Occupied, Reserved, or Maintenance.'],
    ['Payment Status', 'The state of an invoice: Paid, Partially Paid, or Pending.'],
  ],
  [18, 82]
))
body.push(h2('28.2 Status Reference'))
body.push(tableTitle('Table 28-2: Status Meanings'))
body.push(makeTable(
  ['Module', 'Status', 'Meaning'],
  [
    ['Patient', 'Active', 'Registered and not currently admitted.'],
    ['Patient', 'Admitted', 'Currently an inpatient.'],
    ['Patient', 'Discharged', 'Recently discharged from an admission.'],
    ['Patient', 'Inactive', 'Record deactivated.'],
    ['Appointment', 'Pending', 'Requested, not yet confirmed.'],
    ['Appointment', 'Confirmed', 'Confirmed by staff.'],
    ['Appointment', 'Completed', 'Visit finished.'],
    ['Appointment', 'Cancelled', 'Visit cancelled.'],
    ['Admission', 'Admitted', 'Currently an inpatient.'],
    ['Admission', 'Discharged', 'Formally discharged; bed freed.'],
    ['Admission', 'Transferred', 'Moved to a different bed.'],
    ['Bed', 'Available', 'Free for a new patient.'],
    ['Bed', 'Occupied', 'In use.'],
    ['Bed', 'Reserved', 'Held for an expected admission.'],
    ['Bed', 'Maintenance', 'Out of service.'],
    ['Invoice', 'Paid', 'Fully settled.'],
    ['Invoice', 'Partially Paid', 'Partly settled; balance remains.'],
    ['Invoice', 'Pending', 'Nothing paid yet.'],
    ['Lab Test', 'Pending', 'Requested, not started.'],
    ['Lab Test', 'In Progress', 'Being processed.'],
    ['Lab Test', 'Completed', 'Result available.'],
  ],
  [22, 22, 56]
))
body.push(h2('28.3 Important Commands'))
body.push(tableTitle('Table 28-3: Development Commands'))
body.push(makeTable(
  ['Command', 'Purpose'],
  [
    ['bun install', 'Install project dependencies.'],
    ['bun run dev', 'Start the development server on port 3000.'],
    ['bun run lint', 'Run ESLint to check code quality.'],
    ['bun run db:push', 'Create or update database tables from the Prisma schema.'],
    ['bun run db:seed', 'Populate the database with sample data and demo users.'],
    ['bun run db:generate', 'Regenerate the Prisma client after schema changes.'],
  ],
  [32, 68]
))
body.push(h2('28.4 Keyboard and UI Conventions'))
body.push(bullet('Press Escape to close any open dialog.'))
body.push(bullet('Use Tab to move between form fields; press Enter to submit a focused form\'s primary button.'))
body.push(bullet('Click a table row to open the record\'s detail view (where supported).'))
body.push(bullet('Use the theme toggle in the top bar to switch between light and dark modes.'))
body.push(h2('28.5 Project Information'))
body.push(p('Application: CarePlus Medical Center — Hospital Management System'))
body.push(p('Version: 1.0.0'))
body.push(p('Technology Stack: Next.js 16, TypeScript 5, Tailwind CSS 4, shadcn/ui, Prisma ORM 6, SQLite, Recharts, Zustand, TanStack Query.'))
body.push(p('Demo Support: Seven demo user accounts are provided (one per role). All use the password password123. See Section 4 for the full list.'))

// ───────────────────────── Assemble document ─────────────────────────
const pgSize = { width: 11906, height: 16838 }
const pgMargin = { top: 1440, bottom: 1440, left: 1701, right: 1417 }

const doc = new Document({
  creator: 'CarePlus Medical Center',
  title: 'Hospital Management System — User Guide',
  description: 'Complete User Manual and System Usage Guide',
  styles: {
    default: {
      document: {
        run: { font: { ascii: 'Calibri', eastAsia: 'Microsoft YaHei' }, size: 22, color: c(P.body) },
        paragraph: { spacing: { line: 312 } },
      },
      heading1: { run: { font: { ascii: 'Calibri', eastAsia: 'SimHei' }, size: 32, bold: true, color: c(P.primary) }, paragraph: { spacing: { before: 400, after: 180 }, outlineLevel: 0 } },
      heading2: { run: { font: { ascii: 'Calibri', eastAsia: 'SimHei' }, size: 28, bold: true, color: c(P.primary) }, paragraph: { spacing: { before: 300, after: 140 }, outlineLevel: 1 } },
      heading3: { run: { font: { ascii: 'Calibri', eastAsia: 'SimHei' }, size: 24, bold: true, color: c(P.accent) }, paragraph: { spacing: { before: 240, after: 100 }, outlineLevel: 2 } },
    },
  },
  sections: [
    // Section 1: Cover
    {
      properties: { page: { size: pgSize, margin: { top: 0, bottom: 0, left: 0, right: 0 } } },
      children: buildCover(),
    },
    // Section 2: Front matter (TOC) — Roman numerals
    {
      properties: {
        type: SectionType.NEXT_PAGE,
        page: { size: pgSize, margin: pgMargin, pageNumbers: { start: 1, formatType: NumberFormat.UPPER_ROMAN } },
      },
      headers: { default: headerBar('CarePlus HMS — User Guide') },
      footers: { default: pageNumFooter() },
      children: [
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { before: 240, after: 360 },
          children: [new TextRun({ text: 'Table of Contents', bold: true, size: 36, color: c(P.primary), font: HFONT })],
        }),
        new TableOfContents('Table of Contents', { hyperlink: true, headingStyleRange: '1-3' }),
        new Paragraph({
          spacing: { before: 200 },
          children: [new TextRun({
            text: 'Note: This Table of Contents is generated via field codes. To ensure page number accuracy after editing, please right-click the TOC and select "Update Field."',
            italics: true, size: 18, color: '888888', font: FONT,
          })],
        }),
        new Paragraph({ children: [new PageBreak(), new TextRun({ text: ' ' })] }),
      ],
    },
    // Section 3: Body — Arabic numerals, reset to 1
    {
      properties: {
        type: SectionType.NEXT_PAGE,
        page: { size: pgSize, margin: pgMargin, pageNumbers: { start: 1, formatType: NumberFormat.DECIMAL } },
      },
      headers: { default: headerBar('CarePlus HMS — User Guide') },
      footers: { default: pageNumFooter() },
      children: body,
    },
  ],
})

const outPath = path.join(__dirname, '..', 'Hospital_Management_System_User_Guide.docx')
Packer.toBuffer(doc).then((buf) => {
  fs.writeFileSync(outPath, buf)
  console.log('✅ Generated:', outPath)
  console.log('   Size:', (buf.length / 1024).toFixed(1), 'KB')
}).catch((err) => {
  console.error('❌ Generation failed:', err)
  process.exit(1)
})
