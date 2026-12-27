<!-- Hospix branded header -->
<div align="center">

<img src="https://capsule-render.vercel.app/api?type=waving&color=0:0B1F33,100:0D9488&height=220&section=header&text=Hospix%20HMS&fontSize=56&fontColor=FFFFFF&desc=Hospital%20Management%20System&descSize=20&descAlignY=70" width="100%" alt="Hospix HMS healthcare banner" />

**A modern digital platform for organized hospital management.**

![Next.js](https://img.shields.io/badge/Next.js-0B1F33?style=for-the-badge&logo=nextdotjs&logoColor=white)
![React](https://img.shields.io/badge/React-0D9488?style=for-the-badge&logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-0B1F33?style=for-the-badge&logo=typescript&logoColor=white)
![Prisma](https://img.shields.io/badge/Prisma-0D9488?style=for-the-badge&logo=prisma&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-0B1F33?style=for-the-badge&logo=tailwindcss&logoColor=white)

[Overview](#project-overview) · [Tech Stack](#tech-stack) · [Setup](#installation--setup) · [Developer](#developer)

</div>

---

## Project Overview

Hospix HMS is a hospital management web application built with Next.js, React and TypeScript. It aims to support organized healthcare workflows through a clean, responsive interface and a structured database layer.

### Project Goals

- Organize hospital management workflows.
- Provide a responsive, user-friendly interface.
- Keep the application architecture maintainable.
- Manage database access through Prisma.

## Tech Stack

| Technology | Purpose |
|---|---|
| Next.js | Web application framework |
| React | User interface development |
| TypeScript | Type safety |
| Prisma | Database access and ORM |
| Tailwind CSS | Styling and responsive layouts |

## Project Structure

```text
Hospix-HMS-/
├── src/       # Application source code
├── prisma/    # Prisma configuration and schema
├── public/    # Static assets
├── tests/     # Testing resources
├── docs/      # Documentation
├── scripts/   # Utility scripts
└── README.md
```

## Installation & Setup

### Prerequisites

- Node.js and npm
- A database configured for the Prisma schema

### 1. Clone the repository

```bash
git clone https://github.com/subhan0202/Hospix-HMS-.git
cd Hospix-HMS-
```

### 2. Install dependencies

```bash
npm install
```

### 3. Configure the environment

Create a `.env` file in the project root and set `DATABASE_URL` according to the datasource in `prisma/schema.prisma`.

```env
DATABASE_URL="your_database_connection_url"
```

Do not commit your real `.env` file or database credentials.

### 4. Generate the Prisma client

```bash
npx prisma generate
```

### 5. Start the development server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## Developer

<div align="center">

**Subhan Imran**  
Frontend & Full Stack Web Developer

[![GitHub](https://img.shields.io/badge/GitHub-subhan0202-0B1F33?style=for-the-badge&logo=github&logoColor=white)](https://github.com/subhan0202)

If you find this project useful, consider giving it a star.

<img src="https://capsule-render.vercel.app/api?type=waving&color=0:0D9488,100:0B1F33&height=110&section=footer&text=Hospix%20HMS&fontSize=24&fontColor=FFFFFF&fontAlignY=65" width="100%" alt="Hospix HMS footer" />

</div>
