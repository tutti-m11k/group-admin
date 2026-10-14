import { NextRequest, NextResponse } from 'next/server';

const SESSION_COOKIE = 'group-admin.admin-session';
const backendUrl = process.env.API_URL || 'http://127.0.0.1:8000';

async function handler(request: NextRequest, context: { params: Promise<{ path: string[] }> }) {
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  if (!token) {
    return NextResponse.json({ detail: 'Sesja wygasła. Zaloguj się ponownie.' }, { status: 401 });
  }

  const { path } = await context.params;
  const target = `${backendUrl}/${path.join('/')}${request.nextUrl.search}`;
  const headers = new Headers(request.headers);
  for (const name of ['host', 'connection', 'content-length', 'cookie']) headers.delete(name);
  headers.set('Authorization', `Bearer ${token}`);

  const init: RequestInit & { duplex?: 'half' } = { method: request.method, headers };
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    init.body = request.body;
    init.duplex = 'half';
  }

  const response = await fetch(target, init);
  const responseHeaders = new Headers(response.headers);
  for (const name of ['content-encoding', 'content-length', 'transfer-encoding', 'connection']) responseHeaders.delete(name);
  return new NextResponse(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers: responseHeaders,
  });
}

export { handler as GET, handler as POST, handler as PUT, handler as PATCH, handler as DELETE };
