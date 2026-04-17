import { NextRequest, NextResponse } from 'next/server';
import { updateSession } from '@/lib/supabase/middleware';

/**
 * Subdomain routing for Kitchen Land:
 *
 *   kitchen.land        → marketing landing page (/)
 *   app.kitchen.land    → app pages (/inventory, /recipes, /meal-plan)
 *
 * Local development:
 *   localhost:3000       → landing page
 *   app.localhost:3000   → app pages
 *
 * Auth:
 *   On the app subdomain, unauthenticated users are redirected to /login.
 *   /login and /signup are always public.
 */

const APP_SUBDOMAINS = ['app'];
const PUBLIC_APP_ROUTES = ['/login', '/signup', '/auth/callback'];

function getSubdomain(host: string): string | null {
  const hostname = host.split(':')[0];

  if (hostname.endsWith('.localhost')) {
    return hostname.replace('.localhost', '');
  }

  const parts = hostname.split('.');
  if (parts.length >= 3) {
    return parts[0];
  }

  return null;
}

const PASSTHROUGH_PATTERNS = [
  /^\/_next/,
  /^\/api\//,
  /^\/favicon\.ico$/,
];

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (PASSTHROUGH_PATTERNS.some((p) => p.test(pathname))) {
    return NextResponse.next();
  }

  const host = request.headers.get('host') || '';
  const subdomain = getSubdomain(host);
  const isAppSubdomain = APP_SUBDOMAINS.includes(subdomain || '');

  if (isAppSubdomain) {
    // Refresh session and check auth
    const { response, user } = await updateSession(request);

    const isPublicAppRoute = PUBLIC_APP_ROUTES.some((route) => pathname.startsWith(route));

    // Unauthenticated user trying to access a protected app route
    if (!user && !isPublicAppRoute) {
      const url = request.nextUrl.clone();
      url.pathname = '/login';
      url.searchParams.set('redirectTo', pathname === '/' ? '/inventory' : pathname);
      return NextResponse.redirect(url);
    }

    // Authenticated user hitting root — send to inventory
    if (user && pathname === '/') {
      const url = request.nextUrl.clone();
      url.pathname = '/inventory';
      return NextResponse.rewrite(url);
    }

    // Authenticated user visiting auth pages — send to app
    if (user && isPublicAppRoute) {
      const url = request.nextUrl.clone();
      url.pathname = '/inventory';
      return NextResponse.redirect(url);
    }

    return response;
  }

  // Marketing domain (kitchen.land) — only serve root
  if (pathname !== '/') {
    const url = request.nextUrl.clone();
    const currentHost = host.split(':')[0];
    const port = host.includes(':') ? `:${host.split(':')[1]}` : '';

    if (currentHost === 'localhost') {
      url.host = `app.localhost${port}`;
    } else {
      url.host = `app.${currentHost}${port}`;
    }

    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!_next/static|_next/image).*)'],
};
