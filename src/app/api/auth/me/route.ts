import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import type { Role } from '@/lib/types'

export const runtime = 'nodejs'

// Returns the demo user accounts available for login (no password hashes).
export async function GET() {
  const users = await db.user.findMany({
    select: { id: true, email: true, name: true, role: true, avatarColor: true, active: true },
    orderBy: { name: 'asc' },
  })
  return NextResponse.json(users.map((u) => ({ ...u, role: u.role as Role })))
}
