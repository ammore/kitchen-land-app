import { NextRequest, NextResponse } from 'next/server';

/**
 * Auth routing for Kitchen Land app (app.kitchen.land / localhost:3000):
 * - /login and /signup are public
 * - Authenticated users visiting / or /login or /signup go to /inventory
 * - Unauthenticated users visiting protected app routes go to /login?redirectTo=...
 *
 * Full database session validation happens in Server Layouts and API routes.
 * Note: The marketing site (kitchen.land) is hosted separately on S3 + CloudFront
 * (see code/kitchen-land-site).
 */

const PUBLIC_APP_ROUTES = ['/login', '/signup'];

const PASSTHROUGH_PATTERNS = [
  /^\/_next/,
  /^\/api\//,
  /^\/favicon\.ico$/,
];

const SESSION_COOKIE_NAMES = [
  'better-auth.session_token',
  '__Secure-better-auth.session_token',
];

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (PASSTHROUGH_PATTERNS.some((p) => p.test(pathname))) {
    return NextResponse.next();
  }

  const hasSessionCookie = SESSION_COOKIE_NAMES.some((name) =>
    Boolean(request.cookies.get(name)?.value)
  );
  const isPublicAppRoute = PUBLIC_APP_ROUTES.some((route) => pathname.startsWith(route));

  if (!hasSessionCookie && !isPublicAppRoute) {
    const url = request.nextUrl.clone();
    url.pathname = '/login';
    url.searchParams.set('redirectTo', pathname === '/' ? '/inventory' : pathname);
    return NextResponse.redirect(url);
  }

  if (hasSessionCookie && (pathname === '/' || isPublicAppRoute)) {
    const url = request.nextUrl.clone();
    url.pathname = '/inventory';
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!_next/static|_next/image).*)'],
};
