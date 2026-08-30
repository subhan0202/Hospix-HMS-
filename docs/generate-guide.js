// CarePlus Medical Center — Hospital Management System User Guide
// Generates a professional .docx user manual with cover, TOC, screenshots, tables, callouts.
// Run: bun run docs/generate-guide.js

const {
  Document, Packer, Paragraph, TextRun, Header, Footer, PageNumber, NumberFormat,
  AlignmentType, HeadingLevel, PageBreak, SectionType, TableOfContents,
  Table, TableRow, TableCell, WidthType, BorderStyle, ShadingType, TableLayoutType,
  ImageRun, LevelFormat, convertInchesToTwip,
} = require('docx')
const fs = require('fs')
const path = require('path')
const sizeOf = require('image-size').imageSize || require('image-size')

// ───────────────────────── Palette (Mint Medical) ─────────────────────────
const P = {
  primary: '#0E2030',      // dark navy — headings
  body: '#1E2E40',         // body text
  secondary: '#4A6580',    // captions
  accent: '#0E7C86',       // medical teal — table headers, lines
  surface: '#F0F6FA',      // light tint for table rows / callouts
  bg: '#0E2030',           // cover background
  titleColor: '#FFFFFF',
  subtitleColor: '#B8D4E3',
  metaColor: '#8FB3C9',
  footerColor: '#6E8FA8',
}
const c = (hex) => hex.replace('#', '')

// ───────────────────────── Borders & helpers ─────────────────────────
const noBorders = {
  top: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
  bottom: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
  left: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
  right: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
  insideHorizontal: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
  insideVertical: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
}
const allNoBorders = noBorders

const tableBorder = (color = P.secondary) => ({
  top: { style: BorderStyle.SINGLE, size: 4, color: c(color) },
  bottom: { style: BorderStyle.SINGLE, size: 4, color: c(color) },
  left: { style: BorderStyle.SINGLE, size: 4, color: c(color) },
  right: { style: BorderStyle.SINGLE, size: 4, color: c(color) },
  insideHorizontal: { style: BorderStyle.SINGLE, size: 4, color: c('D6E2EC') },
  insideVertical: { style: BorderStyle.SINGLE, size: 4, color: c('D6E2EC') },
})

// ───────────────────────── Component builders ─────────────────────────
function h1(text) {
  return new Paragraph({
    heading: HeadingLevel.HEADING_1,
    spacing: { before: 480, after: 200 },
    children: [new TextRun({ text, bold: true, size: 36, color: c(P.primary), font: { ascii: 'Calibri' } })],
  })
}
function h2(text) {
  return new Paragraph({
    heading: HeadingLevel.HEADING_2,
    spacing: { before: 320, after: 140 },
    children: [new TextRun({ text, bold: true, size: 28, color: c(P.accent), font: { ascii: 'Calibri' } })],
  })
}
function h3(text) {
  return new Paragraph({
    heading: HeadingLevel.HEADING_3,
    spacing: { before: 240, after: 100 },
    children: [new TextRun({ text, bold: true, size: 24, color: c(P.primary), font: { ascii: 'Calibri' } })],
  })
}
function body(text, opts = {}) {
  return new Paragraph({
    alignment: AlignmentType.JUSTIFIED,
    spacing: { line: 312, after: 120, ...opts.spacing },
    children: [new TextRun({ text, size: 22, color: c(P.body), font: { ascii: 'Calibri' }, ...opts.run })],
  })
}
function bodyRich(runs, opts = {}) {
  return new Paragraph({
    alignment: AlignmentType.JUSTIFIED,
    spacing: { line: 312, after: 120, ...opts.spacing },
    children: runs,
  })
}
function run(text, opts = {}) {
  return new TextRun({ text, size: 22, color: c(P.body), font: { ascii: 'Calibri' }, ...opts })
}
function bullet(text, level = 0) {
  return new Paragraph({
    bullet: { level },
    spacing: { line: 300, after: 80 },
    children: [new TextRun({ text, size: 22, color: c(P.body), font: { ascii: 'Calibri' } })],
  })
}
function bulletRich(runs, level = 0) {
  return new Paragraph({
    bullet: { level },
    spacing: { line: 300, after: 80 },
    children: runs,
  })
}
function numbered(text, ref = 'main-list') {
  return new Paragraph({
    numbering: { reference: ref, level: 0 },
    spacing: { line: 300, after: 80 },
    children: [new TextRun({ text, size: 22, color: c(P.body), font: { ascii: 'Calibri' } })],
  })
}
function caption(text) {
  return new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: { before: 80, after: 240 },
    children: [new TextRun({ text, italics: true, size: 18, color: c(P.secondary), font: { ascii: 'Calibri' } })],
  })
}
function pageBreak() {
  return new Paragraph({ children: [new PageBreak()] })
}

// Callout box (TIP / NOTE / WARNING)
function callout(type, title, text) {
  const styles = {
    TIP: { bg: 'E8F5E9', border: '2E7D32', icon: 'TIP', titleColor: '1B5E20' },
    NOTE: { bg: 'E3F2FD', border: '1565C0', icon: 'NOTE', titleColor: '0D47A1' },
    WARNING: { bg: 'FFF3E0', border: 'E65100', icon: 'WARNING', titleColor: 'BF360C' },
  }
  const s = styles[type]
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    layout: TableLayoutType.FIXED,
    borders: {
      top: { style: BorderStyle.SINGLE, size: 4, color: s.border },
      bottom: { style: BorderStyle.SINGLE, size: 4, color: s.border },
      left: { style: BorderStyle.SINGLE, size: 24, color: s.border },
      right: { style: BorderStyle.SINGLE, size: 4, color: s.border },
      insideHorizontal: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
      insideVertical: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
    },
    rows: [new TableRow({
      cantSplit: true,
      children: [new TableCell({
        shading: { type: ShadingType.CLEAR, fill: s.bg },
        margins: { top: 120, bottom: 120, left: 200, right: 200 },
        children: [
          new Paragraph({
            spacing: { after: 60 },
            children: [new TextRun({ text: `${type}: ${title}`, bold: true, size: 22, color: s.titleColor, font: { ascii: 'Calibri' } })],
          }),
          new Paragraph({
            spacing: { line: 300 },
            children: [new TextRun({ text, size: 21, color: c(P.body), font: { ascii: 'Calibri' } })],
          }),
        ],
      })],
    })],
  })
}

// Code block (monospace, shaded)
function codeBlock(text) {
  const lines = text.split('\n')
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    layout: TableLayoutType.FIXED,
    borders: {
      top: { style: BorderStyle.SINGLE, size: 4, color: c(P.secondary) },
      bottom: { style: BorderStyle.SINGLE, size: 4, color: c(P.secondary) },
      left: { style: BorderStyle.SINGLE, size: 4, color: c(P.secondary) },
      right: { style: BorderStyle.SINGLE, size: 4, color: c(P.secondary) },
      insideHorizontal: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
      insideVertical: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
    },
    rows: [new TableRow({
      cantSplit: true,
      children: [new TableCell({
        shading: { type: ShadingType.CLEAR, fill: 'F5F7FA' },
        margins: { top: 120, bottom: 120, left: 200, right: 200 },
        children: lines.map(l => new Paragraph({
          spacing: { line: 280, after: 0 },
          children: [new TextRun({ text: l || ' ', size: 20, color: c(P.primary), font: { ascii: 'Consolas' } })],
        })),
      })],
    })],
  })
}

// Image with caption — preserves aspect ratio, fits page width
function image(filename, captionText, maxWidthPx = 560) {
  const imgPath = path.join(__dirname, 'screenshots', filename)
  if (!fs.existsSync(imgPath)) {
    return [body(`[Screenshot not available: ${filename}]`)]
  }
  const buf = fs.readFileSync(imgPath)
  const dim = sizeOf(buf)
  const ratio = dim.height / dim.width
  const w = Math.min(maxWidthPx, dim.width)
  const h = Math.round(w * ratio)
  return [
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 160, after: 60 },
      children: [new ImageRun({ data: buf, transformation: { width: w, height: h }, type: 'png' })],
    }),
    caption(captionText),
  ]
}

// Simple table builder
function makeTable(headers, rows, colWidths) {
  const totalWidth = 9000
  const widths = colWidths || headers.map(() => Math.floor(totalWidth / headers.length))
  const headerRow = new TableRow({
    tableHeader: true,
    cantSplit: true,
    children: headers.map((h, i) => new TableCell({
      width: { size: widths[i], type: WidthType.DXA },
      shading: { type: ShadingType.CLEAR, fill: c(P.accent) },
      margins: { top: 80, bottom: 80, left: 120, right: 120 },
      children: [new Paragraph({
        alignment: AlignmentType.LEFT,
        children: [new TextRun({ text: h, bold: true, size: 20, color: 'FFFFFF', font: { ascii: 'Calibri' } })],
      })],
    })),
  })
  const dataRows = rows.map((r, ri) => new TableRow({
    cantSplit: true,
    children: r.map((cell, i) => new TableCell({
      width: { size: widths[i], type: WidthType.DXA },
      shading: { type: ShadingType.CLEAR, fill: ri % 2 === 0 ? 'FFFFFF' : c(P.surface) },
      margins: { top: 80, bottom: 80, left: 120, right: 120 },
      children: [new Paragraph({
        spacing: { line: 280 },
        children: [new TextRun({ text: String(cell), size: 20, color: c(P.body), font: { ascii: 'Calibri' } })],
      })],
    })),
  }))
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    layout: TableLayoutType.FIXED,
    borders: tableBorder(),
    rows: [headerRow, ...dataRows],
  })
}

// ───────────────────────── Cover (R1 — Pure Paragraph) ─────────────────────────
function buildCover() {
  const padL = 1200, padR = 800
  const accentLeft = { style: BorderStyle.SINGLE, size: 8, color: c(P.accent), space: 12 }
  const children = []

  // Top whitespace
  children.push(new Paragraph({ spacing: { before: 4200 } }))

  // English label with accent bottom border
  children.push(new Paragraph({
    indent: { left: padL, right: padR }, spacing: { after: 500 },
    border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: c(P.accent), space: 8 } },
    children: [new TextRun({
      text: 'H O S P I T A L   M A N A G E M E N T   S Y S T E M',
      size: 18, color: c(P.accent), font: { ascii: 'Calibri' }, characterSpacing: 40,
    })],
  }))

  // Main title — 2 lines
  const titleLines = ['Hospital Management', 'System — User Guide']
  for (let i = 0; i < titleLines.length; i++) {
    children.push(new Paragraph({
      indent: { left: padL },
      spacing: { after: i < titleLines.length - 1 ? 100 : 300, line: 920, lineRule: 'atLeast' },
      children: [new TextRun({
        text: titleLines[i], size: 80, bold: true,
        color: c(P.titleColor), font: { ascii: 'Arial' },
      })],
    }))
  }

  // Subtitle
  children.push(new Paragraph({
    indent: { left: padL }, spacing: { after: 800 },
    children: [new TextRun({
      text: 'Complete User Manual and System Usage Guide',
      size: 26, color: c(P.subtitleColor), font: { ascii: 'Arial' },
    })],
  }))

  // Meta lines with left accent border
  const metaLines = [
    'Application: CarePlus Medical Center',
    'Version: 1.0.0',
    'Document Date: ' + new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }),
    'Platform: Next.js 16 · TypeScript · Prisma (SQLite)',
  ]
  for (const line of metaLines) {
    children.push(new Paragraph({
      indent: { left: padL + 200 }, spacing: { after: 80 },
      border: { left: accentLeft },
      children: [new TextRun({ text: line, size: 24, color: c(P.metaColor), font: { ascii: 'Arial' } })],
    }))
  }

  // Bottom whitespace
  children.push(new Paragraph({ spacing: { before: 3200 } }))

  // Footer
  children.push(new Paragraph({
    indent: { left: padL, right: padR },
    border: { top: { style: BorderStyle.SINGLE, size: 2, color: c(P.accent), space: 8 } },
    spacing: { before: 200 },
    children: [
      new TextRun({ text: 'CarePlus Medical Center', size: 16, color: c(P.footerColor), font: { ascii: 'Arial' } }),
      new TextRun({ text: '                                        ' }),
      new TextRun({ text: 'Confidential — Internal Use', size: 16, color: c(P.footerColor), font: { ascii: 'Arial' } }),
    ],
  }))

  return [new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    layout: TableLayoutType.FIXED,
    borders: allNoBorders,
    rows: [new TableRow({
      height: { value: 16838, rule: 'exact' },
      children: [new TableCell({
        shading: { type: ShadingType.CLEAR, fill: c(P.bg) },
        borders: noBorders,
        children,
      })],
    })],
  })]
}

// ───────────────────────── Footer (page number) ─────────────────────────
function pageFooter() {
  return new Footer({
    children: [new Paragraph({
      alignment: AlignmentType.CENTER,
      children: [
        new TextRun({ text: 'CarePlus HMS — User Guide  |  Page ', size: 18, color: c(P.secondary), font: { ascii: 'Calibri' } }),
        new TextRun({ children: [PageNumber.CURRENT], size: 18, color: c(P.secondary), font: { ascii: 'Calibri' } }),
      ],
    })],
  })
}
function pageHeader() {
  return new Header({
    children: [new Paragraph({
      alignment: AlignmentType.RIGHT,
      border: { bottom: { style: BorderStyle.SINGLE, size: 4, color: c(P.accent), space: 4 } },
      children: [new TextRun({ text: 'Hospital Management System — User Guide', size: 18, color: c(P.secondary), italics: true, font: { ascii: 'Calibri' } })],
    })],
  })
}

// ───────────────────────── Body content ─────────────────────────
function buildBody() {
  const ch = []

  // ============ 1. INTRODUCTION ============
  ch.push(h1('1. Introduction'))
  ch.push(body('The Hospital Management System (HMS) is a comprehensive, web-based application designed to digitize and streamline the day-to-day operations of CarePlus Medical Center. It replaces manual, paper-based record-keeping with a unified digital platform that connects every clinical, administrative, and financial workflow within the hospital.'))

  ch.push(h3('1.1 Purpose'))
  ch.push(body('The system provides a single, centralized dashboard from which hospital administrators, doctors, receptionists, nurses, pharmacists, lab technicians, and accountants can manage patients, doctors, appointments, admissions, beds, pharmacy inventory, laboratory tests, billing, staff, and reports. Every module is interconnected so that data entered in one place — for example, a patient admission — automatically updates related modules such as bed availability and patient status.'))

  ch.push(h3('1.2 Who Should Use This Guide'))
  ch.push(body('This User Guide is intended for all staff members who interact with the system, including:'))
  ch.push(bullet('Hospital Administrators — full access to all modules and configuration.'))
  ch.push(bullet('Doctors — manage patient records, appointments, lab requests, and admissions.'))
  ch.push(bullet('Receptionists — register patients, book appointments, admit patients, and generate invoices.'))
  ch.push(bullet('Nurses — view patient and admission information, monitor bed status.'))
  ch.push(bullet('Pharmacists — manage medicine inventory, stock, and expiry.'))
  ch.push(bullet('Laboratory Technicians — manage lab tests and enter results.'))
  ch.push(bullet('Accountants — manage billing, payments, and financial reports.'))

  ch.push(h3('1.3 Main Benefits'))
  ch.push(bullet('Centralized, interconnected records across all hospital departments.'))
  ch.push(bullet('Real-time dashboard with live statistics, charts, and alerts.'))
  ch.push(bullet('Role-based access control so each user sees only what they need.'))
  ch.push(bullet('Automated validation that prevents duplicate appointments, invalid dates, and inconsistent data.'))
  ch.push(bullet('Printable invoices, lab reports, and patient profiles.'))
  ch.push(bullet('Search, filter, and pagination on every major list for fast record retrieval.'))

  ch.push(h3('1.4 Problems Solved'))
  ch.push(body('The system addresses common hospital operational challenges including lost or duplicated patient files, double-booked appointments, expired or out-of-stock medicines going unnoticed, unclear bed availability, manual billing errors, and disconnected departmental records. By unifying these workflows into one application with automatic validation and cross-module updates, the HMS reduces errors, saves time, and improves the quality of patient care.'))

  ch.push(...image('01-login.png', 'Figure 1.1: CarePlus HMS Login Screen with role-based quick demo login'))

  ch.push(callout('NOTE', 'Demo Authentication', 'This system uses demonstration-grade authentication with bcrypt-hashed passwords stored in the database and a browser-held session. It is suitable for training, prototyping, and academic submission. For a production deployment, additional server-side session enforcement and HTTPS should be added.'))

  // ============ 2. SYSTEM REQUIREMENTS ============
  ch.push(h1('2. System Requirements'))
  ch.push(body('The application is a Next.js 16 web application with a Node.js runtime and a SQLite database. The following requirements apply based on the actual project configuration.'))

  ch.push(h3('2.1 Server / Development Environment'))
  ch.push(makeTable(
    ['Requirement', 'Details'],
    [
      ['Operating System', 'Windows 10/11, macOS, or Linux (Ubuntu 20.04+)'],
      ['Node.js', 'Version 18 or higher (Node 20+ recommended)'],
      ['Package Manager', 'Bun (preferred) or npm / yarn'],
      ['Runtime', 'Next.js 16 with the Node.js runtime'],
      ['Language', 'TypeScript 5'],
      ['Framework', 'Next.js 16 (App Router)'],
      ['Database', 'SQLite (file-based, via Prisma ORM)'],
      ['ORM', 'Prisma Client 6.x'],
      ['Styling', 'Tailwind CSS 4 + shadcn/ui component library'],
      ['Charts', 'Recharts 2.x'],
      ['State Management', 'Zustand (client) + TanStack Query (server)'],
      ['Password Hashing', 'bcryptjs'],
    ],
    [3000, 6000],
  ))

  ch.push(h3('2.2 Client / Browser Requirements'))
  ch.push(makeTable(
    ['Requirement', 'Details'],
    [
      ['Browser', 'Modern evergreen browser (Chrome, Edge, Firefox, Safari)'],
      ['JavaScript', 'Enabled (the application is a client-rendered SPA)'],
      ['Screen Size', 'Responsive from 360px (mobile) to 1920px+ (desktop)'],
      ['Internet', 'Required only to load the page; data is served from the local API'],
    ],
    [3000, 6000],
  ))

  ch.push(h3('2.3 Hardware Requirements'))
  ch.push(bullet('CPU: dual-core 2 GHz or faster.'))
  ch.push(bullet('RAM: 4 GB minimum (8 GB recommended for development).'))
  ch.push(bullet('Disk: 500 MB free for project, dependencies, and database.'))
  ch.push(callout('NOTE', 'Versions not specified', 'If a specific library version cannot be determined from the project, it is listed as "latest compatible" in the package.json. Run "bun install" or "npm install" to resolve exact versions.'))

  // ============ 3. INSTALLATION AND SETUP ============
  ch.push(h1('3. Installation and Setup Guide'))
  ch.push(body('This section walks through setting up and running the CarePlus Hospital Management System on a fresh development machine. Commands shown are the actual commands used by this project.'))

  ch.push(h3('3.1 Prerequisites'))
  ch.push(numbered('Install Node.js 18+ from https://nodejs.org (LTS recommended).', 'setup'))
  ch.push(numbered('Install Bun (the project\'s package manager) from https://bun.sh, or use npm instead.', 'setup'))

  ch.push(h3('3.2 Install Dependencies'))
  ch.push(body('Open a terminal in the project root and run:'))
  ch.push(codeBlock('bun install\n# or: npm install'))

  ch.push(h3('3.3 Configure the Database'))
  ch.push(body('The project uses a SQLite database. The database URL is configured in the .env file:'))
  ch.push(codeBlock('DATABASE_URL="file:/home/z/my-project/db/custom.db"'))

  ch.push(h3('3.4 Push the Database Schema'))
  ch.push(body('Create all tables from the Prisma schema:'))
  ch.push(codeBlock('bun run db:push'))

  ch.push(h3('3.5 Generate the Prisma Client'))
  ch.push(body('Generate the typed database client:'))
  ch.push(codeBlock('bun run db:generate'))

  ch.push(h3('3.6 Seed Sample Data'))
  ch.push(body('Populate the database with realistic sample data (departments, doctors, patients, appointments, medicines, invoices, staff, and demo user accounts):'))
  ch.push(codeBlock('bun run db:seed'))

  ch.push(h3('3.7 Start the Development Server'))
  ch.push(body('Launch the application on port 3000:'))
  ch.push(codeBlock('bun run dev'))
  ch.push(body('The application will be available at the local development URL shown in the terminal (http://localhost:3000). Use the Preview Panel to view it.'))

  ch.push(h3('3.8 Demo Login Accounts'))
  ch.push(body('After seeding, the following demo accounts are available. The password for every account is: password123'))
  ch.push(makeTable(
    ['Email', 'Role', 'Access Scope'],
    [
      ['admin@careplus.pk', 'ADMIN', 'All modules'],
      ['doctor@careplus.pk', 'DOCTOR', 'Patients, appointments, labs, admissions, departments'],
      ['reception@careplus.pk', 'RECEPTIONIST', 'Patients, appointments, admissions, beds, billing, departments'],
      ['nurse@careplus.pk', 'NURSE', 'Patients, admissions, beds, appointments, laboratory'],
      ['pharmacy@careplus.pk', 'PHARMACIST', 'Pharmacy only'],
      ['lab@careplus.pk', 'LAB_TECHNICIAN', 'Laboratory only'],
      ['accounts@careplus.pk', 'ACCOUNTANT', 'Billing, reports, patients'],
    ],
    [3200, 2200, 3600],
  ))

  ch.push(callout('TIP', 'Re-seeding', 'You can re-seed the database at any time by running "bun run db:seed" again. This will wipe and recreate all sample data.'))
  ch.push(callout('WARNING', 'Do not use in production', 'The seed script deletes all existing data before inserting sample records. Never run it against a production database containing real patient information.'))

  // ============ 4. LOGIN AND AUTHENTICATION ============
  ch.push(h1('4. Login and Authentication'))
  ch.push(body('The login screen is the entry point to the system. It features a branded two-panel layout with the hospital identity on the left and the sign-in form on the right.'))

  ch.push(h3('4.1 The Login Process'))
  ch.push(numbered('Open the application URL in your browser. The login screen appears.', 'login'))
  ch.push(numbered('Enter your registered email address in the Email field.', 'login'))
  ch.push(numbered('Enter your password in the Password field. Use the eye icon to toggle password visibility.', 'login'))
  ch.push(numbered('Click the "Sign in to dashboard" button.', 'login'))
  ch.push(numbered('On success, you are taken to the Dashboard. On failure, an error toast explains the problem.', 'login'))

  ch.push(h3('4.2 Quick Demo Login'))
  ch.push(body('Below the sign-in form, six quick-demo role buttons are listed. Clicking any of them instantly signs you in as that role — useful for exploring the system without typing credentials.'))

  ch.push(h3('4.3 Logout'))
  ch.push(body('To sign out, click your user avatar in the top-right corner of the top navigation bar and choose "Logout" from the dropdown menu. A confirmation toast appears and you are returned to the login screen.'))

  ch.push(h3('4.4 Authentication Errors'))
  ch.push(makeTable(
    ['Error Message', 'Cause', 'Solution'],
    [
      ['Invalid credentials.', 'Wrong email or password', 'Re-enter credentials; use password123 for demo accounts'],
      ['Email and password are required.', 'Empty field(s)', 'Fill in both fields'],
      ['Login failed.', 'Server or network issue', 'Ensure the dev server is running and refresh the page'],
    ],
    [3200, 2800, 3000],
  ))

  ch.push(h3('4.5 Role-Based Access'))
  ch.push(body('After login, the sidebar navigation only shows modules the signed-in user\'s role is permitted to access. For example, a Pharmacist sees only the Dashboard and Pharmacy modules, while an Administrator sees all thirteen modules. The full role-to-module mapping is documented in Section 21 (User Roles and Permissions).'))

  // ============ 5. DASHBOARD ============
  ch.push(h1('5. Dashboard'))
  ch.push(body('The Dashboard is the landing page after login. It provides a real-time, at-a-glance overview of hospital operations, pulling live data from every module.'))

  ch.push(...image('02-dashboard.png', 'Figure 5.1: Dashboard with live statistics, charts, and recent activity'))

  ch.push(h3('5.1 Summary Statistic Cards'))
  ch.push(body('Eight statistic cards sit at the top of the dashboard. Each card is clickable and navigates to the relevant module:'))
  ch.push(makeTable(
    ['Card', 'What It Shows', 'Why Useful'],
    [
      ['Total Patients', 'Count of all registered patients', 'Tracks patient base growth'],
      ['Total Doctors', 'Count of active doctors', 'Confirms medical staff capacity'],
      ['Appointments Today', 'Appointments scheduled today', 'Daily workload indicator'],
      ['Available Beds', 'Beds currently free', 'Instant capacity check'],
      ['Total Staff', 'All staff across departments', 'Workforce overview'],
      ["Today's Revenue", 'Invoice totals collected today', 'Daily financial performance'],
      ['Pending Appointments', 'Appointments awaiting confirmation', 'Actionable follow-up list'],
      ['Pending Invoices', 'Invoices with outstanding balance', 'Outstanding collections'],
    ],
    [2400, 3400, 3200],
  ))

  ch.push(h3('5.2 Alert Banners'))
  ch.push(body('When the system detects conditions requiring attention, colored alert banners appear below the stat cards:'))
  ch.push(bullet('Amber banner — medicines low on stock (links to Pharmacy).'))
  ch.push(bullet('Rose banner — expired medicines (links to Pharmacy).'))
  ch.push(bullet('Sky banner — pending lab tests awaiting results (links to Laboratory).'))
  ch.push(body('Clicking a banner navigates directly to the relevant module to resolve the issue.'))

  ch.push(h3('5.3 Charts'))
  ch.push(body('Four charts visualize trends and distributions:'))
  ch.push(bullet('Patient Registrations — line chart of new patients over the last 7 days.'))
  ch.push(bullet('Appointment Status — pie chart showing the split between Pending, Confirmed, Completed, and Cancelled appointments.'))
  ch.push(bullet('Revenue (7 days) — bar chart of daily collected revenue.'))
  ch.push(bullet('Department Statistics — grouped bar chart comparing doctor and patient counts per department.'))

  ch.push(h3('5.4 Recent Activity Panels'))
  ch.push(body('Four panels list the most recent records for quick scanning: Recent Patients, Upcoming Appointments, Recent Payments, and Recent Appointments. Each panel has a "View all" link that jumps to the full module list.'))

  ch.push(h3('5.5 Bed Occupancy Summary'))
  ch.push(body('A footer card summarizes bed occupancy with four large numbers: Available, Occupied, Reserved, and Maintenance — giving an instant read on ward capacity.'))

  ch.push(callout('TIP', 'Auto-refresh', 'The dashboard data refreshes automatically every 60 seconds, so the numbers stay current without manual reloading.'))

  // ============ 6. NAVIGATION AND SIDEBAR ============
  ch.push(h1('6. Navigation and Sidebar'))
  ch.push(body('The application uses a left sidebar for primary navigation, a top bar for search and user actions, and a sticky footer with hospital branding. All modules are grouped in the sidebar by function.'))

  ch.push(h3('6.1 Sidebar Structure'))
  ch.push(body('The sidebar groups modules into five sections:'))
  ch.push(makeTable(
    ['Group', 'Modules'],
    [
      ['Overview', 'Dashboard'],
      ['Clinical', 'Patients, Doctors, Appointments, Departments'],
      ['Ward', 'Admissions, Beds & Rooms'],
      ['Services', 'Pharmacy, Laboratory'],
      ['Finance', 'Billing'],
      ['Administration', 'Staff, Reports, Settings'],
    ],
    [2800, 6200],
  ))

  ch.push(h3('6.2 Module Overview'))
  ch.push(makeTable(
    ['Module', 'Purpose'],
    [
      ['Dashboard', 'Live hospital overview and KPIs'],
      ['Patients', 'Register and manage patient records and profiles'],
      ['Doctors', 'Manage doctor profiles, schedules, and fees'],
      ['Appointments', 'Book, confirm, complete, and cancel appointments'],
      ['Departments', 'Manage hospital departments and head doctors'],
      ['Admissions', 'Admit, transfer, and discharge patients'],
      ['Beds & Rooms', 'Visual bed map; manage rooms and bed status'],
      ['Pharmacy', 'Medicine inventory, stock, expiry, suppliers'],
      ['Laboratory', 'Lab test requests, results, and printable reports'],
      ['Billing', 'Invoices, line items, payments, printable invoices'],
      ['Staff', 'Manage non-doctor staff records'],
      ['Reports', 'Date-filtered reports with print and CSV export'],
      ['Settings', 'Hospital profile, currency, and user account'],
    ],
    [2400, 6600],
  ))

  ch.push(h3('6.3 Top Navigation Bar'))
  ch.push(body('The top bar contains: a global search field (left/center), a notifications bell with unread count badge, a light/dark theme toggle, and the user profile dropdown (avatar, name, role badge). On mobile, a hamburger menu replaces the persistent sidebar with a slide-in drawer.'))

  ch.push(h3('6.4 Footer'))
  ch.push(body('A sticky footer displays the hospital name, system version (v1.0.0), and copyright. It stays anchored to the bottom of the viewport on short pages and is pushed down naturally when content overflows.'))

  ch.push(callout('NOTE', 'Mobile behavior', 'On screens narrower than 1024px, the sidebar collapses off-canvas. Tap the hamburger icon in the top bar to open it as an overlay drawer with a dimmed backdrop.'))

  // ============ 7. PATIENT MANAGEMENT ============
  ch.push(h1('7. Patient Management'))
  ch.push(body('The Patients module is the core clinical record system. Every patient registered here becomes the anchor for appointments, admissions, lab tests, and invoices across the hospital.'))

  ch.push(...image('03-patients.png', 'Figure 7.1: Patients list with search, filters, and pagination'))

  ch.push(h3('7.1 The Patient List'))
  ch.push(body('The list displays every patient with their auto-generated Patient ID, name, gender, age, contact, blood group, department, CNIC, registration date, and status. The list supports search, three filters (Status, Gender, Department), and pagination with selectable page sizes (10/20/50/100).'))

  ch.push(h3('7.2 Adding a Patient'))
  ch.push(numbered('Click the "Add Patient" button in the top-right.', 'add-pt'))
  ch.push(numbered('The Add Patient dialog opens with all fields.', 'add-pt'))
  ch.push(numbered('Fill in the required fields (Full Name is mandatory; CNIC must be unique).', 'add-pt'))
  ch.push(numbered('Click "Add Patient" to save. A success toast confirms and the new patient appears at the top of the list.', 'add-pt'))

  ch.push(...image('09-add-patient.png', 'Figure 7.2: Add Patient form dialog'))

  ch.push(h3('7.3 Patient Form Fields'))
  ch.push(makeTable(
    ['Field', 'Description'],
    [
      ['Patient ID', 'Auto-generated unique identifier (format PT-0001). Assigned by the system; not editable.'],
      ['Full Name *', "Patient's complete name. Minimum 3 characters. Required."],
      ['Guardian Name', "Father's or guardian's name."],
      ['Date of Birth', 'Used to auto-calculate the patient\'s age.'],
      ['Gender', 'Male, Female, or Other.'],
      ['Blood Group', 'A+, A-, B+, B-, O+, O-, AB+, AB-, or Unknown.'],
      ['CNIC / National ID', 'National identity number. Must be unique across all patients.'],
      ['Phone', "Patient's primary contact number."],
      ['Email', "Patient's email address (validated for format)."],
      ['Emergency Contact', 'Phone number for next of kin / emergency.'],
      ['Address', 'Residential address.'],
      ['Medical History', 'Free-text notes on prior conditions (e.g. Hypertension, Diabetes).'],
      ['Allergies', 'Known allergies (e.g. Penicillin, Pollen).'],
      ['Department', 'Primary department the patient is associated with (optional).'],
      ['Status', 'Active, Admitted, Discharged, or Inactive.'],
    ],
    [2800, 6200],
  ))

  ch.push(h3('7.4 Editing a Patient'))
  ch.push(body('Click the pencil icon on a patient row to open the Edit dialog. All fields except the Patient ID are editable. Changes are saved with the "Save Changes" button.'))

  ch.push(h3('7.5 Deleting a Patient'))
  ch.push(body('Click the trash icon to open a confirmation dialog. The system blocks deletion if the patient has existing appointments, admissions, or invoices — protecting referential integrity. A toast explains which dependent records prevent deletion.'))

  ch.push(h3('7.6 Patient Profile'))
  ch.push(body('Clicking a patient row opens the full patient profile, organized into six tabs:'))

  ch.push(...image('04-patient-profile.png', 'Figure 7.3: Patient profile with tabbed history'))

  ch.push(makeTable(
    ['Tab', 'Contents'],
    [
      ['Personal', 'Full demographic and contact details, registration date, status.'],
      ['Medical', 'Medical history and known allergies.'],
      ['Visits', 'All appointments linked to this patient.'],
      ['Labs', 'All laboratory tests requested for this patient.'],
      ['Billing', 'All invoices issued to this patient with totals and payment status.'],
      ['Admissions', 'Complete admission and discharge history with bed assignments.'],
    ],
    [2200, 6800],
  ))
  ch.push(body('Quick-action buttons at the bottom of the profile let you jump straight to booking an appointment, requesting a lab test, creating an invoice, or admitting the patient. A "Print Profile" button prints the entire profile.'))

  ch.push(callout('TIP', 'Verify before saving', 'Always verify the patient\'s CNIC and phone number before saving. Duplicate CNICs are rejected, and correct contact details are critical for appointment reminders.'))

  // ============ 8. DOCTOR MANAGEMENT ============
  ch.push(h1('8. Doctor Management'))
  ch.push(body('The Doctors module manages all medical practitioner records, their specializations, schedules, consultation fees, and earnings.'))

  ch.push(...image('07-doctors.png', 'Figure 8.1: Doctors list'))

  ch.push(h3('8.1 Doctor List'))
  ch.push(body('The list shows each doctor with their Doctor ID, name (with color avatar), specialization, department, contact, consultation fee, years of experience, and status. Search and filters (Status, Department) help locate doctors quickly.'))

  ch.push(h3('8.2 Adding a Doctor'))
  ch.push(numbered('Click "Add Doctor".', 'add-doc'))
  ch.push(numbered('Fill in name (required, min 3 chars), specialization, department, qualification, experience, contact details, consultation fee, available days/time, and status.', 'add-doc'))
  ch.push(numbered('Pick a profile color from the 9-color palette — this becomes the doctor\'s avatar color across the app.', 'add-doc'))
  ch.push(numbered('Click "Add Doctor" to save. The Doctor ID (DOC-0001) is auto-generated.', 'add-doc'))

  ch.push(h3('8.3 Doctor Form Fields'))
  ch.push(makeTable(
    ['Field', 'Description'],
    [
      ['Doctor ID', 'Auto-generated (DOC-0001). Not editable.'],
      ['Name *', 'Full name. Minimum 3 characters. Required.'],
      ['Profile Color', 'Avatar color chosen from a 9-color palette.'],
      ['Specialization', 'e.g. Cardiologist, Neurologist, Pediatrician.'],
      ['Department', 'Primary department the doctor belongs to.'],
      ['Qualification', 'e.g. MBBS, FCPS / MBBS, MD.'],
      ['Experience (Years)', 'Years of professional experience. Non-negative.'],
      ['Phone / Email', 'Contact details. Email is format-validated.'],
      ['Consultation Fee', 'Fee charged per visit (in PKR). Non-negative.'],
      ['Available Days', 'CSV of working days (e.g. Mon,Tue,Wed,Thu,Fri).'],
      ['Available Time', 'Working hours range (e.g. 09:00-17:00).'],
      ['Status', 'Active, On Leave, or Inactive.'],
    ],
    [2800, 6200],
  ))

  ch.push(h3('8.4 Doctor Profile'))
  ch.push(body('Clicking a doctor row opens a detail view with three tabs: Profile (full info), Appointments (all appointments assigned), and Earnings (total billed, collected, and outstanding computed from linked invoices). A Print button is available.'))

  ch.push(h3('8.5 Deleting a Doctor'))
  ch.push(body('Deletion is blocked if the doctor has existing appointments or admissions. If the doctor is a department head, that assignment is cleared first.'))

  // ============ 9. DEPARTMENT MANAGEMENT ============
  ch.push(h1('9. Department Management'))
  ch.push(body('The Departments module organizes the hospital\'s clinical units. Each department can have a head doctor and contains its doctors, patients, and staff.'))

  ch.push(...image('07-departments.png', 'Figure 9.1: Departments card grid'))

  ch.push(h3('9.1 Department List'))
  ch.push(body('Departments are shown as a responsive card grid. Each card shows the department name, description, head doctor, and three mini-statistics: number of doctors, number of patients, and number of staff. A search bar filters departments by name.'))

  ch.push(h3('9.2 Adding a Department'))
  ch.push(numbered('Click "Add Department".', 'add-dept'))
  ch.push(numbered('Enter the department name (required, min 2 chars, must be unique).', 'add-dept'))
  ch.push(numbered('Optionally add a description and select a head doctor from the doctors list.', 'add-dept'))
  ch.push(numbered('Click "Add Department" to save.', 'add-dept'))

  ch.push(h3('9.3 Department Detail'))
  ch.push(body('Clicking a card opens the department detail view, showing the head doctor, a list of all doctors assigned to the department, and patient/staff counts. The department can be edited or deleted from here.'))

  ch.push(callout('WARNING', 'Deletion safeguard', 'A department cannot be deleted while it has doctors assigned. Reassign or remove the doctors first.'))

  // ============ 10. APPOINTMENT MANAGEMENT ============
  ch.push(h1('10. Appointment Management'))
  ch.push(body('The Appointments module handles the complete appointment lifecycle: booking, confirmation, completion, and cancellation, with validation to prevent conflicts.'))

  ch.push(...image('05-appointments.png', 'Figure 10.1: Appointments list with stat cards and filters'))

  ch.push(h3('10.1 Appointment Stat Cards'))
  ch.push(body('Four stat cards at the top summarize: Today\'s Appointments, Pending, Confirmed, and Completed. Clicking a card filters the list by that status.'))

  ch.push(h3('10.2 The Appointment List'))
  ch.push(body('The list shows each appointment\'s ID and reason, patient (with avatar), doctor, date/time, department, and status. Filters include Status, Doctor, Department, and a specific Date. A search box finds appointments by patient name, ID, or reason.'))

  ch.push(h3('10.3 Booking an Appointment'))
  ch.push(numbered('Click "Book Appointment".', 'book-appt'))
  ch.push(numbered('Select the patient (required).', 'book-appt'))
  ch.push(numbered('Select the doctor (required). The department auto-fills from the doctor\'s department.', 'book-appt'))
  ch.push(numbered('Choose a date (defaults to today).', 'book-appt'))
  ch.push(numbered('Choose a time slot from the dropdown (09:00 to 16:00 in 30-minute increments).', 'book-appt'))
  ch.push(numbered('Enter a reason and optional notes.', 'book-appt'))
  ch.push(numbered('Set the status (defaults to Pending).', 'book-appt'))
  ch.push(numbered('Click "Book Appointment" to save.', 'book-appt'))

  ch.push(...image('06-appointment-form.png', 'Figure 10.2: Book Appointment form'))

  ch.push(h3('10.4 Appointment Statuses'))
  ch.push(makeTable(
    ['Status', 'Meaning', 'Badge Color'],
    [
      ['Pending', 'Booked but not yet confirmed by the clinic', 'Amber (warning)'],
      ['Confirmed', 'Confirmed by staff; patient expected', 'Teal (info)'],
      ['Completed', 'Appointment took place and was concluded', 'Green (success)'],
      ['Cancelled', 'Appointment cancelled by patient or staff', 'Red (destructive)'],
    ],
    [2200, 4800, 2000],
  ))

  ch.push(h3('10.5 Updating Status'))
  ch.push(body('Each row has a dropdown of contextual actions: Confirm (only when Pending), Mark Completed (only when Confirmed), and Cancel (when not already Cancelled or Completed). Status changes take effect immediately and update the dashboard.'))

  ch.push(h3('10.6 Validation Rules'))
  ch.push(bullet('Patient, doctor, date, and time are all required.'))
  ch.push(bullet('The date must be a valid calendar date.'))
  ch.push(bullet('A doctor cannot have two non-cancelled appointments at the same date and time — the system rejects duplicates with a clear error message.'))
  ch.push(bullet('Past dates trigger a soft warning.'))

  ch.push(callout('WARNING', 'Duplicate prevention', 'If you try to book the same doctor for the same date and time as an existing (non-cancelled) appointment, the system blocks the operation. Choose a different slot or cancel the existing appointment first.'))

  // ============ 11. ADMISSION MANAGEMENT ============
  ch.push(h1('11. Admission Management'))
  ch.push(body('The Admissions module manages inpatient stays: admitting patients to beds, transferring them between beds, and discharging them.'))

  ch.push(h3('11.1 Admitting a Patient'))
  ch.push(numbered('Click "Admit Patient".', 'admit'))
  ch.push(numbered('Select the patient (required).', 'admit'))
  ch.push(numbered('Select the attending doctor (required).', 'admit'))
  ch.push(numbered('Select an available bed from the dropdown (only Available beds are listed).', 'admit'))
  ch.push(numbered('Set the admission date (defaults to today) and an optional expected discharge date.', 'admit'))
  ch.push(numbered('Enter the diagnosis and any notes.', 'admit'))
  ch.push(numbered('Click "Admit Patient" to save.', 'admit'))

  ch.push(body('On save, the system automatically: marks the chosen bed as Occupied, sets the patient\'s status to Admitted, and links the admission to the patient profile.'))

  ch.push(h3('11.2 Admission Statuses'))
  ch.push(makeTable(
    ['Status', 'Meaning'],
    [
      ['Admitted', 'Patient is currently in the hospital occupying a bed'],
      ['Discharged', 'Patient has been formally discharged; bed is freed'],
      ['Transferred', 'Patient moved to a different bed within the hospital'],
    ],
    [2400, 6600],
  ))

  ch.push(h3('11.3 Discharging a Patient'))
  ch.push(body('From the admissions list, click the "Discharge" action on an Admitted row. A confirmation dialog appears. On confirm, the system sets the actual discharge date, marks the bed Available again, and sets the patient\'s status to Discharged.'))

  ch.push(h3('11.4 Transferring a Patient'))
  ch.push(body('Click "Transfer" on an Admitted row, then pick a new available bed. The system frees the old bed, occupies the new bed, and updates the admission record — all atomically.'))

  ch.push(callout('NOTE', 'Cross-module sync', 'Admission actions automatically update the Beds & Rooms module and the patient\'s status in the Patients module. You never have to manually update bed status after admitting or discharging.'))

  // ============ 12. ROOM AND BED MANAGEMENT ============
  ch.push(h1('12. Room and Bed Management'))
  ch.push(body('The Beds & Rooms module provides a visual, color-coded map of every bed in the hospital, grouped by room.'))

  ch.push(...image('07-beds---rooms.png', 'Figure 12.1: Visual bed map grouped by room'))

  ch.push(h3('12.1 Stat Cards'))
  ch.push(body('Five stat cards summarize bed status: Total Beds, Available, Occupied, Reserved, and Maintenance.'))

  ch.push(h3('12.2 The Bed Map'))
  ch.push(body('Each room is rendered as a card with its room number, type badge, floor, daily charge, and a grid of bed tiles. Each bed tile is color-coded by status:'))
  ch.push(makeTable(
    ['Bed Status', 'Color', 'Meaning'],
    [
      ['Available', 'Emerald (green)', 'Bed is free and can be assigned to a new admission'],
      ['Occupied', 'Rose (red)', 'Bed is currently in use by an admitted patient'],
      ['Reserved', 'Amber (yellow)', 'Bed is held for an incoming patient'],
      ['Maintenance', 'Muted gray', 'Bed is out of service for cleaning or repair'],
    ],
    [2400, 2400, 4200],
  ))
  ch.push(body('Occupied tiles display the patient\'s name. Clicking any tile opens a dialog to change its status (for Available / Reserved / Maintenance beds) or to view the occupant (for Occupied beds).'))

  ch.push(h3('12.3 Room Types'))
  ch.push(makeTable(
    ['Room Type', 'Typical Daily Charge', 'Description'],
    [
      ['General Ward', 'PKR 3,000', 'Shared ward with multiple beds'],
      ['Semi Private', 'PKR 6,000', 'Shared room with 2–3 beds'],
      ['Private Room', 'PKR 12,000', 'Single private room'],
      ['ICU', 'PKR 25,000', 'Intensive Care Unit'],
      ['Emergency', 'PKR 8,000', 'Emergency observation beds'],
    ],
    [2400, 3000, 3600],
  ))

  ch.push(h3('12.4 Adding a Room'))
  ch.push(body('Click "Add Room" and provide the room number (must be unique), room type, floor, daily charge, and the number of beds to create. The system creates the room and auto-generates bed numbers (B001, B002, …).'))

  ch.push(h3('12.5 Releasing Beds'))
  ch.push(body('Beds are released automatically when a patient is discharged through the Admissions module. You can also manually change a bed\'s status via its tile dialog (for example, to mark a bed Reserved or under Maintenance).'))

  ch.push(callout('WARNING', 'Occupied beds', 'You cannot directly set an Occupied bed back to Available from the bed tile — this must be done by discharging the patient through the Admissions module, so that the admission record stays consistent.'))

  // ============ 13. PHARMACY MANAGEMENT ============
  ch.push(h1('13. Pharmacy Management'))
  ch.push(body('The Pharmacy module manages the hospital\'s medicine inventory, stock levels, expiry tracking, and suppliers.'))

  ch.push(...image('07-pharmacy.png', 'Figure 13.1: Pharmacy module with Medicines and Suppliers tabs'))

  ch.push(h3('13.1 Stat Cards & Alerts'))
  ch.push(body('Four stat cards summarize: Total Medicines, Low Stock count, Expired count, and total Stock Value (sum of quantity × purchase price). An amber alerts banner lists up to five low-stock medicines and up to five expired medicines, each clickable.'))

  ch.push(h3('13.2 Medicines Tab'))
  ch.push(body('The medicines table shows each medicine\'s name, generic name, ID, category, manufacturer, batch number, expiry date (with a status pill), stock quantity (with a stock-status pill), and sale price. Filters include Category, Stock status (Low/Out/Ok), and Expiry status (Expired/Soon/Ok).'))

  ch.push(h3('13.3 Medicine Form Fields'))
  ch.push(makeTable(
    ['Field', 'Description'],
    [
      ['Medicine ID', 'Auto-generated (MED-0001). Not editable.'],
      ['Name *', 'Brand name of the medicine. Required.'],
      ['Generic Name', 'Active ingredient(s).'],
      ['Category', 'Analgesic, Antibiotic, NSAID, PPI, Antidiabetic, etc.'],
      ['Manufacturer', 'Pharmaceutical company.'],
      ['Batch Number', 'Manufacturing batch identifier.'],
      ['Expiry Date', 'Used for expiry tracking and alerts.'],
      ['Purchase Price', 'Cost price per unit (PKR). Non-negative.'],
      ['Sale Price', 'Selling price per unit (PKR). Non-negative.'],
      ['Quantity', 'Current stock on hand. Non-negative.'],
      ['Minimum Stock', 'Threshold below which a low-stock alert fires.'],
      ['Supplier', 'Linked supplier record.'],
    ],
    [2800, 6200],
  ))

  ch.push(h3('13.4 Stock and Expiry Status'))
  ch.push(makeTable(
    ['Status Type', 'Values', 'Trigger'],
    [
      ['Stock', 'Ok / Low / Out', 'Low = quantity ≤ minimum stock; Out = quantity ≤ 0'],
      ['Expiry', 'Ok / Soon / Expired', 'Soon = expires within 90 days; Expired = expiry date in the past'],
    ],
    [2400, 3200, 3400],
  ))

  ch.push(h3('13.5 Suppliers Tab'))
  ch.push(body('A card grid of suppliers, each showing contact details and the count of medicines supplied. Click "Add Supplier" to register a new supplier (name required, plus optional phone, email, address).'))

  ch.push(callout('TIP', 'Stock management best practice', 'Review the low-stock and expiry alerts on the dashboard daily. Restock medicines before they hit the minimum threshold, and remove or discount expired stock promptly to avoid dispensing errors.'))

  // ============ 14. LABORATORY MANAGEMENT ============
  ch.push(h1('14. Laboratory Management'))
  ch.push(body('The Laboratory module manages lab test requests, their progress, results entry, and printable reports.'))

  ch.push(...image('07-laboratory.png', 'Figure 14.1: Laboratory module with test list and stat cards'))

  ch.push(h3('14.1 Stat Cards'))
  ch.push(body('Five cards summarize: Total Tests, Pending, In Progress, Completed, and total Lab Revenue (sum of completed test costs).'))

  ch.push(h3('14.2 The Test List'))
  ch.push(body('Each row shows the test name and ID, patient (with avatar), requesting doctor, date, cost, and status. A search box and status filter help locate tests. Contextual action buttons appear based on status:'))
  ch.push(bullet('"Enter Result" — visible for Pending and In Progress tests, opens the result-entry dialog.'))
  ch.push(bullet('"Print" — visible for Completed tests, opens the printable lab report.'))
  ch.push(bullet('"Edit" and "Delete" — always available.'))

  ch.push(h3('14.3 Adding a Lab Test'))
  ch.push(numbered('Click "Add Lab Test".', 'add-lab'))
  ch.push(numbered('Enter or select the test name (a datalist of 15 common tests is provided, or type a custom name).', 'add-lab'))
  ch.push(numbered('Select the patient (required) and the requesting doctor (optional).', 'add-lab'))
  ch.push(numbered('Set the date, cost, reference range, and notes.', 'add-lab'))
  ch.push(numbered('Set the status (defaults to Pending).', 'add-lab'))
  ch.push(numbered('Click "Add Lab Test" to save.', 'add-lab'))

  ch.push(h3('14.4 Entering Results'))
  ch.push(body('Click "Enter Result" on a Pending or In Progress test. In the dialog, set the status to In Progress or Completed, enter the result text, reference range, and any notes, then save. The test moves to the chosen status and becomes printable once Completed.'))

  ch.push(h3('14.5 Printable Lab Report'))
  ch.push(body('For Completed tests, clicking Print opens a formatted lab report containing the hospital header, patient information, test details, the result, reference range, pathologist notes, and a signature line. Use the browser\'s print dialog to print or save as PDF.'))

  // ============ 15. BILLING AND INVOICE MANAGEMENT ============
  ch.push(h1('15. Billing and Invoice Management'))
  ch.push(body('The Billing module creates professional invoices with multiple line items, automatic total calculations, payment tracking, and printable invoices.'))

  ch.push(...image('07-billing.png', 'Figure 15.1: Billing module with invoices and stat cards'))

  ch.push(h3('15.1 Stat Cards'))
  ch.push(body('Four cards summarize billing: Total Invoices, Total Revenue (sum of invoice totals), Total Collected (sum of paid amounts), and Outstanding (sum of unpaid balances). Clicking the Outstanding card filters the list to pending invoices.'))

  ch.push(h3('15.2 Creating an Invoice'))
  ch.push(numbered('Click "Create Invoice".', 'create-inv'))
  ch.push(numbered('Select the patient (required) and optionally the attending doctor.', 'create-inv'))
  ch.push(numbered('Set the invoice date (defaults to today).', 'create-inv'))
  ch.push(numbered('Add line items: each row has a description, category, quantity, and unit price. The line total is computed automatically. Click "Add Item" to add more rows.', 'create-inv'))
  ch.push(numbered('Enter a Discount and Tax (both optional, default 0).', 'create-inv'))
  ch.push(numbered('Enter the Paid Amount. The system computes the balance and payment status automatically.', 'create-inv'))
  ch.push(numbered('Add optional notes and click "Create Invoice".', 'create-inv'))

  ch.push(h3('15.3 Invoice Line-Item Categories'))
  ch.push(makeTable(
    ['Category', 'Typical Use'],
    [
      ['Consultation', 'Doctor consultation fees'],
      ['Laboratory', 'Lab test charges'],
      ['Medicines', 'Dispensed medicine charges'],
      ['Room Charges', 'Daily room rate × number of days'],
      ['Bed Charges', 'ICU / Emergency bed charges'],
      ['Other', 'Any other chargeable service'],
    ],
    [2800, 6200],
  ))

  ch.push(h3('15.4 Automatic Calculations'))
  ch.push(body('The invoice form computes the following live as you type:'))
  ch.push(makeTable(
    ['Value', 'Formula'],
    [
      ['Subtotal', 'Sum of (quantity × unit price) for all line items'],
      ['Total', 'Subtotal − Discount + Tax'],
      ['Balance', 'Total − Paid Amount'],
      ['Payment Status', 'Paid (if Paid = Total), Partially Paid (if 0 < Paid < Total), Pending (if Paid = 0)'],
    ],
    [2800, 6200],
  ))

  ch.push(h3('15.5 Recording a Payment'))
  ch.push(body('Click the "Record Payment" action on an invoice row. A dialog lets you either add to the existing paid amount or set an absolute paid amount. The system recomputes the payment status automatically.'))

  ch.push(h3('15.6 Payment Statuses'))
  ch.push(makeTable(
    ['Status', 'Meaning', 'Badge Color'],
    [
      ['Paid', 'Paid amount equals the total', 'Green (success)'],
      ['Partially Paid', 'Some amount paid, balance remaining', 'Amber (warning)'],
      ['Pending', 'No payment recorded yet', 'Red (destructive)'],
    ],
    [2400, 4200, 2400],
  ))

  ch.push(h3('15.7 Printable Invoice'))
  ch.push(body('Clicking an invoice row opens a professional, printable invoice containing the CarePlus hospital header, invoice meta (number, date), patient and doctor information, an itemized table of services with quantities and amounts, the totals block (subtotal, discount, tax, total, paid, balance), payment status, notes, a "Thank you" footer, and a signature line. Use the browser print dialog to print or save as PDF.'))

  ch.push(callout('TIP', 'Verify totals', 'Before saving an invoice, verify the computed total and balance match the patient\'s expectation. The automatic calculation prevents arithmetic errors common in manual billing.'))

  // ============ 16. STAFF MANAGEMENT ============
  ch.push(h1('16. Staff Management'))
  ch.push(body('The Staff module manages all non-doctor hospital employees: nurses, receptionists, pharmacists, lab technicians, accountants, administrators, security, and others.'))

  ch.push(...image('07-staff.png', 'Figure 16.1: Staff module with list and filters'))

  ch.push(h3('16.1 Staff List'))
  ch.push(body('Each row shows the staff member\'s name (with color avatar), Staff ID, role badge, department, contact, joining date, salary, and status. Filters include Role, Department, and Status, plus a search box covering name, ID, phone, and email.'))

  ch.push(h3('16.2 Adding a Staff Member'))
  ch.push(numbered('Click "Add Staff".', 'add-staff'))
  ch.push(numbered('Enter the name (required, min 3 chars).', 'add-staff'))
  ch.push(numbered('Select the role, department (optional), and status.', 'add-staff'))
  ch.push(numbered('Fill in contact details, joining date, and salary.', 'add-staff'))
  ch.push(numbered('Pick an avatar color from the 9-color palette.', 'add-staff'))
  ch.push(numbered('Click "Add Staff" to save. The Staff ID (STF-0001) is auto-generated.', 'add-staff'))

  ch.push(h3('16.3 Staff Roles'))
  ch.push(makeTable(
    ['Role', 'Typical Responsibilities'],
    [
      ['Nurse', 'Patient care, ward duties, assisting doctors'],
      ['Receptionist', 'Front desk, patient registration, appointments'],
      ['Pharmacist', 'Medicine dispensing, inventory management'],
      ['Lab Technician', 'Sample collection, running tests, entering results'],
      ['Accountant', 'Invoicing, payments, financial reporting'],
      ['Admin', 'System administration, overall coordination'],
      ['Security', 'Hospital security and access control'],
      ['Other', 'Any other staff category'],
    ],
    [2400, 6600],
  ))

  // ============ 17. REPORTS ============
  ch.push(h1('17. Reports'))
  ch.push(body('The Reports module generates date-filtered, printable, and CSV-exportable reports across every area of the hospital.'))

  ch.push(...image('07-reports.png', 'Figure 17.1: Reports module with report-type selector and date filter'))

  ch.push(h3('17.1 Available Reports'))
  ch.push(makeTable(
    ['Report', 'What It Contains', 'Summary Metrics'],
    [
      ['Overview', 'Hospital-wide snapshot', 'Patients, doctors, staff, appointments, revenue, beds, low-stock & expired meds'],
      ['Patient', 'All patients in the date range', 'Total, active, admitted counts'],
      ['Appointment', 'All appointments in the date range', 'Total, completed, cancelled, pending, confirmed'],
      ['Revenue', 'All invoices in the date range', 'Total invoices, revenue, collected, outstanding'],
      ['Pharmacy', 'All medicines (current state)', 'Total medicines, low stock, expired, expiring soon, stock value'],
      ['Laboratory', 'All lab tests in the date range', 'Total, completed, in-progress, pending, revenue'],
      ['Admission', 'All admissions in the date range', 'Total, admitted, discharged, transferred'],
      ['Bed Occupancy', 'All beds (current state)', 'Total, available, occupied, reserved, maintenance, occupancy rate'],
      ['Doctor', 'All doctors with activity counts', 'Total, active, appointments & admissions per doctor'],
    ],
    [2000, 4200, 2800],
  ))

  ch.push(h3('17.2 Using the Date Range Filter'))
  ch.push(body('At the top of the Reports module, two date inputs (From and To) let you scope the report period. The default range is the last 30 days. The date range applies to all reports except Pharmacy and Bed Occupancy, which show current state.'))

  ch.push(h3('17.3 Printing a Report'))
  ch.push(body('Click the "Print" button to open the browser print dialog with a clean, formatted version of the current report. Use it to print directly or save as PDF. The report selector and filter controls are hidden in print output.'))

  ch.push(h3('17.4 Exporting to CSV'))
  ch.push(body('Click the "Export CSV" button to download the current report\'s rows as a CSV file (named, for example, revenue-report.csv). The file can be opened in Excel or any spreadsheet application for further analysis.'))

  // ============ 18. NOTIFICATIONS ============
  ch.push(h1('18. Notifications'))
  ch.push(body('The notification system surfaces important events and conditions that need staff attention, accessible from the bell icon in the top navigation bar.'))

  ch.push(...image('08-notifications.png', 'Figure 18.1: Notifications popover with unread count'))

  ch.push(h3('18.1 Notification Icon and Count'))
  ch.push(body('The bell icon in the top bar displays a red badge with the count of unread notifications. Clicking the bell opens a popover listing the most recent notifications.'))

  ch.push(h3('18.2 Notification Types'))
  ch.push(makeTable(
    ['Type', 'Color', 'Example'],
    [
      ['Warning', 'Amber', 'Low stock alert, medicine expiring soon'],
      ['Danger', 'Red', 'Expired medicine, pending payment balance'],
      ['Info', 'Sky blue', 'Pending lab report, upcoming appointment'],
      ['Success', 'Green', 'Bed available, operation completed'],
    ],
    [2000, 2000, 5000],
  ))

  ch.push(h3('18.3 Reading and Dismissing'))
  ch.push(body('Unread notifications are highlighted with a small dot. Clicking a notification marks it as read. A "Mark all read" button at the top of the popover clears all unread notifications at once. The notification list auto-refreshes every 60 seconds.'))

  // ============ 19. USER ROLES AND PERMISSIONS ============
  ch.push(h1('19. User Roles and Permissions'))
  ch.push(body('The system implements role-based access control. Each user is assigned one of seven roles, and the sidebar automatically shows only the modules that role is permitted to access.'))

  ch.push(h3('19.1 Role Permissions Table'))
  ch.push(makeTable(
    ['Role', 'Accessible Modules', 'Main Responsibilities'],
    [
      ['ADMIN', 'All modules', 'Full system access; manage staff, settings, and all records'],
      ['DOCTOR', 'Dashboard, Patients, Appointments, Laboratory, Admissions, Departments', 'View and treat patients; manage appointments and lab requests'],
      ['RECEPTIONIST', 'Dashboard, Patients, Appointments, Admissions, Beds & Rooms, Billing, Departments', 'Register patients, book appointments, admit patients, generate invoices'],
      ['NURSE', 'Dashboard, Patients, Admissions, Beds & Rooms, Appointments, Laboratory', 'Monitor patients, beds, and admissions; assist with appointments and labs'],
      ['PHARMACIST', 'Dashboard, Pharmacy', 'Manage medicine inventory, stock, expiry, and suppliers'],
      ['LAB_TECHNICIAN', 'Dashboard, Laboratory', 'Manage lab tests, enter results, print reports'],
      ['ACCOUNTANT', 'Dashboard, Billing, Reports, Patients', 'Manage invoices, payments, and financial reports'],
    ],
    [2000, 4400, 2600],
  ))

  ch.push(callout('NOTE', 'Enforcement scope', 'Role-based visibility is enforced in the navigation UI. API routes are structured to support server-side enforcement in a production deployment, but the current demo relies on client-side role filtering for module visibility.'))

  // ============ 20. SETTINGS ============
  ch.push(h1('20. Settings'))
  ch.push(body('The Settings module configures hospital-wide information and the current user\'s account.'))

  ch.push(...image('07-settings.png', 'Figure 20.1: Settings module with Hospital Profile and User Account tabs'))

  ch.push(h3('20.1 Hospital Profile Tab'))
  ch.push(body('Configure the hospital\'s identity and contact information:'))
  ch.push(makeTable(
    ['Setting', 'Description'],
    [
      ['Hospital Name', 'Display name shown in the sidebar, footer, and printable documents'],
      ['Address', 'Hospital postal address'],
      ['Phone', 'Main contact phone number'],
      ['Email', 'Main contact email'],
      ['Working Hours', 'e.g. "24/7 Emergency · OPD 09:00–21:00"'],
      ['Currency', 'PKR (default), USD, EUR, or GBP — used in billing and reports'],
      ['Tax Rate', 'Default tax percentage applied to new invoices'],
      ['Logo Text', '2–3 character abbreviation shown in the sidebar logo badge (e.g. "CP")'],
    ],
    [2800, 6200],
  ))
  ch.push(body('A live preview card shows how the hospital header will appear with the current settings. Click "Save Changes" to persist; "Reset" reverts unsaved edits.'))

  ch.push(h3('20.2 User Account Tab'))
  ch.push(body('Displays the currently logged-in user\'s profile: avatar, name, email, role badge, and a summary of account details. A "Change Password" form is present; in the current demo it displays a notice that password change is not available in demo mode.'))

  // ============ 21. SEARCH, FILTER AND PAGINATION ============
  ch.push(h1('21. Search, Filter and Pagination'))
  ch.push(body('Every major list view in the system supports a consistent search, filter, and pagination experience for fast record retrieval.'))

  ch.push(h3('21.1 Search'))
  ch.push(body('A search box at the top-left of each list filters records as you type. The fields searched vary by module:'))
  ch.push(makeTable(
    ['Module', 'Searchable Fields'],
    [
      ['Patients', 'Name, Patient ID, Phone, CNIC'],
      ['Doctors', 'Name, Doctor ID, Phone, Specialization'],
      ['Appointments', 'Patient name, Patient ID, Reason, Appointment ID'],
      ['Admissions', 'Patient name, Patient ID, Admission ID, Diagnosis'],
      ['Pharmacy (Medicines)', 'Name, Generic name, Medicine ID, Manufacturer'],
      ['Laboratory', 'Test name, Test ID, Patient name, Patient ID'],
      ['Billing', 'Invoice ID, Patient name, Patient ID'],
      ['Staff', 'Name, Staff ID, Phone, Email'],
    ],
    [2800, 6200],
  ))

  ch.push(h3('21.2 Filters'))
  ch.push(body('Dropdown filters next to the search box scope the list by attribute. Common filters include Status, plus module-specific filters (Gender and Department for patients; Role and Department for staff; Stock and Expiry for medicines; Doctor, Department, and Date for appointments). Multiple filters combine with AND logic.'))

  ch.push(h3('21.3 Pagination'))
  ch.push(body('Each list paginates with a default of 10 rows per page. A page-size selector lets you show 10, 20, 50, or 100 rows. Navigation buttons jump to the first, previous, next, and last page. The current page and total row count are always visible.'))

  ch.push(h3('21.4 Clearing Filters'))
  ch.push(body('To reset filters, set each dropdown back to its "All" option and clear the search box. Some modules provide a dedicated "Reset" button that clears all filters at once.'))

  // ============ 22. PRINTING AND DOCUMENTS ============
  ch.push(h1('22. Printing and Documents'))
  ch.push(body('The system generates professional, printable documents for several record types. All printing uses the browser\'s native print dialog, so you can print directly or save as PDF.'))

  ch.push(h3('22.1 Printable Document Types'))
  ch.push(makeTable(
    ['Document', 'Where to Find It', 'Contents'],
    [
      ['Patient Profile', 'Patient detail → "Print Profile" button', 'Personal, medical, and visit history'],
      ['Invoice', 'Billing → click an invoice row → Print', 'Hospital header, itemized table, totals, signature line'],
      ['Lab Report', 'Laboratory → Completed test → Print', 'Hospital header, patient & test info, result, signature line'],
      ['Appointment Slip', 'Appointments → click a row → Print Slip', 'Appointment details, patient and doctor info'],
      ['Reports', 'Reports module → Print button', 'Date-filtered tabular report with summary'],
    ],
    [2400, 3400, 3200],
  ))

  ch.push(h3('22.2 Printing Steps'))
  ch.push(numbered('Open the record you want to print (patient profile, invoice, lab report, etc.).', 'print'))
  ch.push(numbered('Click the Print button (usually in the top-right of the detail view).', 'print'))
  ch.push(numbered('The browser\'s print preview opens with a clean, formatted document — navigation, sidebars, and other UI chrome are hidden.', 'print'))
  ch.push(numbered('Choose your printer or "Save as PDF", adjust orientation if needed, and print.', 'print'))

  ch.push(callout('TIP', 'Save as PDF', 'In the browser print dialog, choose "Save as PDF" as the destination to create a digital copy of any printable document — useful for emailing invoices or lab reports to patients.'))

  // ============ 23. COMMON WORKFLOWS ============
  ch.push(h1('23. Common Workflows'))
  ch.push(body('This section provides step-by-step instructions for the most frequent tasks in the system.'))

  ch.push(h3('23.1 Register a New Patient'))
  ch.push(numbered('Open the Patients module from the sidebar.', 'wf1'))
  ch.push(numbered('Click "Add Patient".', 'wf1'))
  ch.push(numbered('Enter the required information (Full Name is mandatory; CNIC must be unique).', 'wf1'))
  ch.push(numbered('Click "Add Patient" to save.', 'wf1'))
  ch.push(numbered('Click the new patient row to open their profile and verify the details.', 'wf1'))

  ch.push(h3('23.2 Book an Appointment'))
  ch.push(numbered('Open the Appointments module.', 'wf2'))
  ch.push(numbered('Click "Book Appointment".', 'wf2'))
  ch.push(numbered('Select the patient and the doctor.', 'wf2'))
  ch.push(numbered('Choose a date and an available time slot.', 'wf2'))
  ch.push(numbered('Enter the reason and click "Book Appointment".', 'wf2'))
  ch.push(numbered('Use the row actions to Confirm the appointment when the patient arrives.', 'wf2'))

  ch.push(h3('23.3 Admit a Patient'))
  ch.push(numbered('Open the Admissions module.', 'wf3'))
  ch.push(numbered('Click "Admit Patient".', 'wf3'))
  ch.push(numbered('Select the patient and the attending doctor.', 'wf3'))
  ch.push(numbered('Choose an available bed from the dropdown.', 'wf3'))
  ch.push(numbered('Enter the diagnosis and click "Admit Patient".', 'wf3'))
  ch.push(numbered('The bed is automatically marked Occupied and the patient\'s status becomes Admitted.', 'wf3'))

  ch.push(h3('23.4 Discharge a Patient'))
  ch.push(numbered('Open the Admissions module.', 'wf4'))
  ch.push(numbered('Find the Admitted patient and click "Discharge".', 'wf4'))
  ch.push(numbered('Confirm in the dialog. The bed is freed and the patient\'s status becomes Discharged.', 'wf4'))

  ch.push(h3('23.5 Create and Print an Invoice'))
  ch.push(numbered('Open the Billing module.', 'wf5'))
  ch.push(numbered('Click "Create Invoice".', 'wf5'))
  ch.push(numbered('Select the patient and add line items (description, category, quantity, unit price).', 'wf5'))
  ch.push(numbered('Enter any discount and the paid amount; the total and balance compute automatically.', 'wf5'))
  ch.push(numbered('Click "Create Invoice" to save.', 'wf5'))
  ch.push(numbered('Click the invoice row and then Print to produce a printable invoice.', 'wf5'))

  ch.push(h3('23.6 Enter a Lab Test Result'))
  ch.push(numbered('Open the Laboratory module.', 'wf6'))
  ch.push(numbered('Find the Pending or In Progress test and click "Enter Result".', 'wf6'))
  ch.push(numbered('Set the status to Completed, enter the result, reference range, and notes.', 'wf6'))
  ch.push(numbered('Save. The test is now printable.', 'wf6'))

  ch.push(h3('23.7 Restock a Medicine'))
  ch.push(numbered('Open the Pharmacy module.', 'wf7'))
  ch.push(numbered('Find the medicine (use the Low Stock filter to find candidates quickly).', 'wf7'))
  ch.push(numbered('Click Edit and increase the Quantity.', 'wf7'))
  ch.push(numbered('Save. The low-stock alert clears automatically once stock exceeds the minimum threshold.', 'wf7'))

  // ============ 24. TROUBLESHOOTING ============
  ch.push(h1('24. Troubleshooting'))
  ch.push(body('This section covers common issues and how to resolve them.'))

  ch.push(h3('24.1 Login Problems'))
  ch.push(makeTable(
    ['Problem', 'Possible Cause', 'Solution'],
    [
      ['"Invalid credentials" error', 'Wrong email or password', 'Use the demo password "password123" with a seeded account email'],
      ['Login button does nothing', 'Dev server not running', 'Run "bun run dev" and confirm the server is up'],
      ['Page is blank after login', 'Browser cache or hydration issue', 'Hard refresh (Ctrl+Shift+R) or clear localStorage'],
    ],
    [3000, 3000, 3000],
  ))

  ch.push(h3('24.2 Data and Database'))
  ch.push(makeTable(
    ['Problem', 'Possible Cause', 'Solution'],
    [
      ['Lists are empty', 'Database not seeded', 'Run "bun run db:seed" to populate sample data'],
      ['"Unknown field" API error', 'Prisma client out of date', 'Run "bun run db:generate" to regenerate the client'],
      ['Schema mismatch', 'Schema changed but not pushed', 'Run "bun run db:push" then re-seed'],
    ],
    [3000, 3000, 3000],
  ))

  ch.push(h3('24.3 Form Validation Errors'))
  ch.push(makeTable(
    ['Problem', 'Possible Cause', 'Solution'],
    [
      ['"Full name must be at least 3 characters"', 'Name too short', 'Enter a complete name'],
      ['"A patient with this CNIC already exists"', 'Duplicate CNIC', 'Use a unique CNIC or edit the existing patient'],
      ['"This doctor already has an appointment at the selected date and time"', 'Double-booking', 'Choose a different time slot or doctor'],
      ['"Consultation fee cannot be negative"', 'Negative number entered', 'Enter 0 or a positive value'],
      ['"Cannot delete patient with existing records"', 'Patient has appointments/admissions/invoices', 'Delete or reassign dependent records first'],
    ],
    [4200, 2400, 2400],
  ))

  ch.push(h3('24.4 Permission Errors'))
  ch.push(makeTable(
    ['Problem', 'Possible Cause', 'Solution'],
    [
      ['Module not visible in sidebar', 'Role does not have access', 'Log in as a role that includes the module (see Section 19)'],
      ['Action button missing', 'Status-based visibility', 'e.g. "Confirm" only shows for Pending appointments'],
    ],
    [3000, 3000, 3000],
  ))

  ch.push(h3('24.5 Server Startup'))
  ch.push(makeTable(
    ['Problem', 'Possible Cause', 'Solution'],
    [
      ['Port 3000 already in use', 'Another process on the port', 'Stop the other process or it will have been started already'],
      ['Module not found errors', 'Dependencies not installed', 'Run "bun install" (or "npm install")'],
      ['TypeScript compile errors', 'Code or type error', 'Run "bun run lint" to identify and fix issues'],
    ],
    [3000, 3000, 3000],
  ))

  ch.push(callout('TIP', 'Check the logs', 'The dev server writes to dev.log in the project root. If something is not working, the most recent log lines usually reveal the cause.'))

  // ============ 25. FAQ ============
  ch.push(h1('25. Frequently Asked Questions'))

  const faqs = [
    ['How do I add a patient?', 'Open Patients → "Add Patient" → fill the form → "Add Patient". The Patient ID is auto-generated.'],
    ['How do I edit a doctor?', 'Open Doctors → click the pencil icon on the doctor\'s row → modify fields → "Save Changes".'],
    ['How do I cancel an appointment?', 'Open Appointments → find the appointment → open the actions menu → "Cancel". Only non-cancelled, non-completed appointments can be cancelled.'],
    ['How do I discharge a patient?', 'Open Admissions → find the Admitted patient → "Discharge" → confirm. The bed is freed automatically.'],
    ['How do I add medicine?', 'Open Pharmacy → Medicines tab → "Add Medicine" → fill the form → "Add Medicine".'],
    ['How do I generate an invoice?', 'Open Billing → "Create Invoice" → select patient → add line items → enter paid amount → "Create Invoice".'],
    ['How do I print a report?', 'Open Reports → choose the report type and date range → "Print" (or "Export CSV" for a spreadsheet file).'],
    ['How do I log out?', 'Click your avatar in the top-right → "Logout".'],
    ['How do I switch roles for testing?', 'Log out, then use a quick-demo role button on the login screen to sign in as another role.'],
    ['How do I reset the sample data?', 'Run "bun run db:seed" in the terminal. This wipes and recreates all sample records.'],
    ['Can two patients have the same CNIC?', 'No. The system rejects duplicate CNICs on both create and edit.'],
    ['Can a doctor be double-booked?', 'No. The system blocks appointments that conflict with an existing non-cancelled appointment for the same doctor, date, and time.'],
  ]
  for (const [q, a] of faqs) {
    ch.push(new Paragraph({
      spacing: { before: 200, after: 60 },
      children: [new TextRun({ text: 'Q: ' + q, bold: true, size: 22, color: c(P.primary), font: { ascii: 'Calibri' } })],
    }))
    ch.push(new Paragraph({
      alignment: AlignmentType.JUSTIFIED,
      spacing: { line: 300, after: 120 },
      children: [
        new TextRun({ text: 'A: ', bold: true, size: 22, color: c(P.accent), font: { ascii: 'Calibri' } }),
        new TextRun({ text: a, size: 22, color: c(P.body), font: { ascii: 'Calibri' } }),
      ],
    }))
  }

  // ============ 26. BEST PRACTICES ============
  ch.push(h1('26. Best Practices'))
  ch.push(body('Follow these practices to keep hospital data accurate and the system running smoothly.'))
  ch.push(h3('26.1 Data Accuracy'))
  ch.push(bullet('Always verify a patient\'s name, CNIC, and contact details before saving.'))
  ch.push(bullet('Use the patient profile tabs to review history before making clinical decisions.'))
  ch.push(bullet('Avoid creating duplicate patients — search by name or CNIC first.'))
  ch.push(h3('26.2 Appointments'))
  ch.push(bullet('Confirm pending appointments promptly so the dashboard reflects an accurate workload.'))
  ch.push(bullet('Mark appointments Completed once the visit concludes, to keep statistics accurate.'))
  ch.push(h3('26.3 Pharmacy'))
  ch.push(bullet('Review low-stock and expiry alerts daily from the dashboard.'))
  ch.push(bullet('Restock medicines before they fall below the minimum threshold.'))
  ch.push(bullet('Remove or quarantine expired stock immediately.'))
  ch.push(h3('26.4 Billing'))
  ch.push(bullet('Record payments against invoices promptly so outstanding balances stay current.'))
  ch.push(bullet('Use the correct line-item category so reports stay meaningful.'))
  ch.push(h3('26.5 Security'))
  ch.push(bullet('Use the appropriate user role for each staff member — do not give Administrator access to users who do not need it.'))
  ch.push(bullet('Log out on shared or public computers.'))
  ch.push(bullet('Keep regular database backups (copy the custom.db file).'))

  // ============ 27. SECURITY AND PRIVACY ============
  ch.push(h1('27. Security and Privacy Notes'))
  ch.push(body('This section explains the actual security posture of the system and the responsibilities of its users.'))

  ch.push(h3('27.1 Implemented Security Measures'))
  ch.push(bullet('Passwords are stored as bcrypt hashes — never in plain text.'))
  ch.push(bullet('Role-based access control limits each user\'s visible modules.'))
  ch.push(bullet('Form validation prevents invalid, duplicate, or inconsistent data.'))
  ch.push(bullet('Destructive deletions are guarded by dependency checks and confirmation dialogs.'))

  ch.push(h3('27.2 User Responsibilities'))
  ch.push(bullet('Do not share login credentials. Each user should have their own account.'))
  ch.push(bullet('Use strong, unique passwords.'))
  ch.push(bullet('Limit access according to role — do not assign Administrator privileges casually.'))
  ch.push(bullet('Protect patient information; do not export or share it without authorization.'))
  ch.push(bullet('Log out on shared or public computers.'))
  ch.push(bullet('Maintain regular database backups.'))

  ch.push(callout('WARNING', 'Limited security scope', 'The system\'s actual security capabilities are limited to what is implemented in the project: bcrypt password hashing and client-side role-based module visibility. It does not implement HTTPS enforcement, server-side session validation on every API call, audit logging, or regulatory compliance (such as HIPAA). Do not deploy it with real patient data without adding these controls.'))

  // ============ 28. APPENDIX ============
  ch.push(h1('28. Appendix'))

  ch.push(h3('28.1 Status Reference'))
  ch.push(makeTable(
    ['Entity', 'Possible Statuses'],
    [
      ['Patient', 'Active, Admitted, Discharged, Inactive'],
      ['Doctor', 'Active, On Leave, Inactive'],
      ['Appointment', 'Pending, Confirmed, Completed, Cancelled'],
      ['Admission', 'Admitted, Discharged, Transferred'],
      ['Bed', 'Available, Occupied, Reserved, Maintenance'],
      ['Lab Test', 'Pending, In Progress, Completed'],
      ['Invoice (Payment)', 'Paid, Partially Paid, Pending'],
      ['Staff', 'Active, On Leave, Inactive'],
    ],
    [2800, 6200],
  ))

  ch.push(h3('28.2 ID Formats'))
  ch.push(makeTable(
    ['Entity', 'ID Format', 'Example'],
    [
      ['Patient', 'PT-####', 'PT-0001'],
      ['Doctor', 'DOC-####', 'DOC-0001'],
      ['Appointment', 'AP-####', 'AP-0001'],
      ['Admission', 'ADM-####', 'ADM-0001'],
      ['Medicine', 'MED-####', 'MED-0001'],
      ['Lab Test', 'LAB-####', 'LAB-0001'],
      ['Invoice', 'INV-####', 'INV-0001'],
      ['Staff', 'STF-####', 'STF-0001'],
      ['Bed', 'B###', 'B001'],
    ],
    [2800, 2800, 3400],
  ))

  ch.push(h3('28.3 Important Commands'))
  ch.push(codeBlock('# Install dependencies\nbun install\n\n# Push database schema\nbun run db:push\n\n# Generate Prisma client\nbun run db:generate\n\n# Seed sample data\nbun run db:seed\n\n# Start dev server\nbun run dev\n\n# Lint the code\nbun run lint'))

  ch.push(h3('28.4 Glossary'))
  ch.push(makeTable(
    ['Term', 'Meaning'],
    [
      ['HMS', 'Hospital Management System'],
      ['CNIC', 'Computerized National Identity Card (Pakistan national ID)'],
      ['OPD', 'Outpatient Department'],
      ['ICU', 'Intensive Care Unit'],
      ['ENT', 'Ear, Nose, and Throat'],
      ['PKR', 'Pakistani Rupee (default currency)'],
      ['ORM', 'Object-Relational Mapping (Prisma)'],
      ['SPA', 'Single-Page Application'],
      ['KPI', 'Key Performance Indicator'],
    ],
    [2400, 6600],
  ))

  ch.push(h3('28.5 Document Information'))
  ch.push(makeTable(
    ['Field', 'Value'],
    [
      ['Document Title', 'Hospital Management System — User Guide'],
      ['Application', 'CarePlus Medical Center'],
      ['Version', '1.0.0'],
      ['Document Date', new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })],
      ['Technology Stack', 'Next.js 16, TypeScript, Tailwind CSS 4, shadcn/ui, Prisma, SQLite, Recharts'],
      ['Intended Audience', 'Hospital staff, administrators, and project evaluators'],
    ],
    [2800, 6200],
  ))

  ch.push(new Paragraph({ spacing: { before: 400 } }))
  ch.push(new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: { before: 400 },
    border: { top: { style: BorderStyle.SINGLE, size: 4, color: c(P.accent), space: 8 } },
    children: [new TextRun({ text: '— End of User Guide —', size: 20, italics: true, color: c(P.secondary), font: { ascii: 'Calibri' } })],
  }))

  return ch
}

// ───────────────────────── Document assembly ─────────────────────────
const pgSize = { width: 11906, height: 16838 }
const pgMargin = { top: 1440, bottom: 1440, left: 1440, right: 1440 }

const doc = new Document({
  creator: 'CarePlus Medical Center',
  title: 'Hospital Management System — User Guide',
  description: 'Complete User Manual and System Usage Guide',
  styles: {
    default: {
      document: {
        run: { font: { ascii: 'Calibri' }, size: 22, color: c(P.body) },
        paragraph: { spacing: { line: 312 } },
      },
      heading1: {
        run: { font: { ascii: 'Calibri' }, size: 36, bold: true, color: c(P.primary) },
        paragraph: { spacing: { before: 480, after: 200 }, outlineLevel: 0 },
      },
      heading2: {
        run: { font: { ascii: 'Calibri' }, size: 28, bold: true, color: c(P.accent) },
        paragraph: { spacing: { before: 320, after: 140 }, outlineLevel: 1 },
      },
      heading3: {
        run: { font: { ascii: 'Calibri' }, size: 24, bold: true, color: c(P.primary) },
        paragraph: { spacing: { before: 240, after: 100 }, outlineLevel: 2 },
      },
    },
  },
  numbering: {
    config: [
      { reference: 'main-list', levels: [{ level: 0, format: LevelFormat.DECIMAL, text: '%1.', alignment: AlignmentType.START, style: { paragraph: { indent: { left: 720, hanging: 360 } } } }] },
      { reference: 'setup', levels: [{ level: 0, format: LevelFormat.DECIMAL, text: '%1.', alignment: AlignmentType.START, style: { paragraph: { indent: { left: 720, hanging: 360 } } } }] },
      { reference: 'login', levels: [{ level: 0, format: LevelFormat.DECIMAL, text: '%1.', alignment: AlignmentType.START, style: { paragraph: { indent: { left: 720, hanging: 360 } } } }] },
      { reference: 'add-pt', levels: [{ level: 0, format: LevelFormat.DECIMAL, text: '%1.', alignment: AlignmentType.START, style: { paragraph: { indent: { left: 720, hanging: 360 } } } }] },
      { reference: 'add-doc', levels: [{ level: 0, format: LevelFormat.DECIMAL, text: '%1.', alignment: AlignmentType.START, style: { paragraph: { indent: { left: 720, hanging: 360 } } } }] },
      { reference: 'add-dept', levels: [{ level: 0, format: LevelFormat.DECIMAL, text: '%1.', alignment: AlignmentType.START, style: { paragraph: { indent: { left: 720, hanging: 360 } } } }] },
      { reference: 'book-appt', levels: [{ level: 0, format: LevelFormat.DECIMAL, text: '%1.', alignment: AlignmentType.START, style: { paragraph: { indent: { left: 720, hanging: 360 } } } }] },
      { reference: 'admit', levels: [{ level: 0, format: LevelFormat.DECIMAL, text: '%1.', alignment: AlignmentType.START, style: { paragraph: { indent: { left: 720, hanging: 360 } } } }] },
      { reference: 'add-lab', levels: [{ level: 0, format: LevelFormat.DECIMAL, text: '%1.', alignment: AlignmentType.START, style: { paragraph: { indent: { left: 720, hanging: 360 } } } }] },
      { reference: 'create-inv', levels: [{ level: 0, format: LevelFormat.DECIMAL, text: '%1.', alignment: AlignmentType.START, style: { paragraph: { indent: { left: 720, hanging: 360 } } } }] },
      { reference: 'add-staff', levels: [{ level: 0, format: LevelFormat.DECIMAL, text: '%1.', alignment: AlignmentType.START, style: { paragraph: { indent: { left: 720, hanging: 360 } } } }] },
      { reference: 'print', levels: [{ level: 0, format: LevelFormat.DECIMAL, text: '%1.', alignment: AlignmentType.START, style: { paragraph: { indent: { left: 720, hanging: 360 } } } }] },
      { reference: 'wf1', levels: [{ level: 0, format: LevelFormat.DECIMAL, text: '%1.', alignment: AlignmentType.START, style: { paragraph: { indent: { left: 720, hanging: 360 } } } }] },
      { reference: 'wf2', levels: [{ level: 0, format: LevelFormat.DECIMAL, text: '%1.', alignment: AlignmentType.START, style: { paragraph: { indent: { left: 720, hanging: 360 } } } }] },
      { reference: 'wf3', levels: [{ level: 0, format: LevelFormat.DECIMAL, text: '%1.', alignment: AlignmentType.START, style: { paragraph: { indent: { left: 720, hanging: 360 } } } }] },
      { reference: 'wf4', levels: [{ level: 0, format: LevelFormat.DECIMAL, text: '%1.', alignment: AlignmentType.START, style: { paragraph: { indent: { left: 720, hanging: 360 } } } }] },
      { reference: 'wf5', levels: [{ level: 0, format: LevelFormat.DECIMAL, text: '%1.', alignment: AlignmentType.START, style: { paragraph: { indent: { left: 720, hanging: 360 } } } }] },
      { reference: 'wf6', levels: [{ level: 0, format: LevelFormat.DECIMAL, text: '%1.', alignment: AlignmentType.START, style: { paragraph: { indent: { left: 720, hanging: 360 } } } }] },
      { reference: 'wf7', levels: [{ level: 0, format: LevelFormat.DECIMAL, text: '%1.', alignment: AlignmentType.START, style: { paragraph: { indent: { left: 720, hanging: 360 } } } }] },
    ],
  },
  sections: [
    // ── Section 1: Cover (no page number, no header/footer) ──
    {
      properties: {
        page: { size: pgSize, margin: { top: 0, bottom: 0, left: 0, right: 0 } },
      },
      children: buildCover(),
    },
    // ── Section 2: Table of Contents (Roman numerals) ──
    {
      properties: {
        type: SectionType.NEXT_PAGE,
        page: {
          size: pgSize,
          margin: pgMargin,
          pageNumbers: { start: 1, formatType: NumberFormat.UPPER_ROMAN },
        },
      },
      headers: { default: pageHeader() },
      footers: { default: pageFooter() },
      children: [
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { before: 480, after: 360 },
          children: [new TextRun({ text: 'Table of Contents', bold: true, size: 36, color: c(P.primary), font: { ascii: 'Calibri' } })],
        }),
        new TableOfContents('Table of Contents', {
          hyperlink: true,
          headingStyleRange: '1-3',
        }),
        new Paragraph({
          spacing: { before: 200 },
          children: [new TextRun({
            text: 'Note: This Table of Contents is generated via field codes. To ensure page number accuracy after editing, please right-click the TOC and select "Update Field."',
            italics: true, size: 18, color: '888888',
          })],
        }),
        new Paragraph({ children: [new PageBreak()] }),
      ],
    },
    // ── Section 3: Body (Arabic numerals from 1) ──
    {
      properties: {
        type: SectionType.NEXT_PAGE,
        page: {
          size: pgSize,
          margin: pgMargin,
          pageNumbers: { start: 1, formatType: NumberFormat.DECIMAL },
        },
      },
      headers: { default: pageHeader() },
      footers: { default: pageFooter() },
      children: buildBody(),
    },
  ],
})

// ───────────────────────── Write file ─────────────────────────
const OUT = path.join(__dirname, 'Hospital_Management_System_User_Guide.docx')
Packer.toBuffer(doc).then((buf) => {
  fs.writeFileSync(OUT, buf)
  console.log('✅ Generated:', OUT)
  console.log('   Size:', (buf.length / 1024).toFixed(1), 'KB')
}).catch((e) => {
  console.error('❌ Generation failed:', e)
  process.exit(1)
})
