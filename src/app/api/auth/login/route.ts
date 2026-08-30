import { NextResponse } from 'next/server'
import bcrypt from 'bcryptjs'
import { db } from '@/lib/db'
import type { Role } from '@/lib/types'

export const runtime = 'nodejs'

export async function POST(req: Request) {
  try {
    const { email, password } = await req.json()
    if (!email || !password) {
      return NextResponse.json({ error: 'Email and password are required.' }, { status: 400 })
    }
    const user = await db.user.findUnique({ where: { email: String(email).toLowerCase().trim() } })
    if (!user || !user.active) {
      return NextResponse.json({ error: 'Invalid credentials.' }, { status: 401 })
    }
    const ok = await bcrypt.compare(String(password), user.passwordHash)
    if (!ok) {
      return NextResponse.json({ error: 'Invalid credentials.' }, { status: 401 })
    }
    return NextResponse.json({
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role as Role,
      avatarColor: user.avatarColor,
    })
  } catch {
    return NextResponse.json({ error: 'Login failed.' }, { status: 500 })
  }
}
