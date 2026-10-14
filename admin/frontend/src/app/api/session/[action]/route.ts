import { NextRequest, NextResponse } from 'next/server';

const SESSION_COOKIE = 'group-admin.admin-session';
const backendUrl = process.env.API_URL || 'http://127.0.0.1:8000';
const PUBLIC_ACTIONS = new Set(['login', 'forgot-password', 'reset-password']);

export async function POST(request: NextRequest, context: { params: Promise<{ action: string }> }) {
  const { action } = await context.params;
  if (action === 'logout') {
    const token = request.cookies.get(SESSION_COOKIE)?.value;
    if (token) {
      await fetch(`${backendUrl}/admin/logout`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      }).catch(() => undefined);
    }
    const response = NextResponse.json({ detail: 'Wylogowano' });
    response.cookies.delete(SESSION_COOKIE);
    return response;
  }
  if (!PUBLIC_ACTIONS.has(action)) {
    return NextResponse.json({ detail: 'Nieznana operacja sesji' }, { status: 404 });
  }

  const backendResponse = await fetch(`${backendUrl}/admin/${action}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: await request.text(),
    cache: 'no-store',
  });
  const raw = await backendResponse.text();
  let payload: Record<string, unknown> = {};
  try {
    payload = raw ? JSON.parse(raw) : {};
  } catch {
    payload = { detail: raw || 'Nieprawidłowa odpowiedź serwera' };
  }
  if (!backendResponse.ok) {
    return NextResponse.json(payload, { status: backendResponse.status });
  }

  if (action !== 'login') return NextResponse.json(payload);
  const token = String(payload.access_token || '');
  if (!token) return NextResponse.json({ detail: 'Serwer nie zwrócił tokenu sesji' }, { status: 502 });
  const forwardedProtocol = request.headers.get('x-forwarded-proto');
  const response = NextResponse.json({ authenticated: true });
  response.cookies.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: forwardedProtocol === 'https' || request.nextUrl.protocol === 'https:',
    sameSite: 'lax',
    path: '/',
    maxAge: 2 * 60 * 60,
  });
  return response;
}
