import { headers } from 'next/headers';
import { NextResponse } from 'next/server';
import { auth } from './auth';

export interface AuthUser {
  id: string;
  email: string;
  name: string;
}

export async function getServerUser(reqHeaders?: Headers): Promise<AuthUser | null> {
  const hdrs = reqHeaders ?? (await headers());
  const session = await auth.api.getSession({ headers: hdrs });
  if (!session?.user) return null;
  return {
    id: session.user.id,
    email: session.user.email,
    name: session.user.name,
  };
}

export async function requireApiUser(
  reqHeaders: Headers
): Promise<{ user: AuthUser; error: null } | { user: null; error: NextResponse }> {
  const user = await getServerUser(reqHeaders);
  if (!user) {
    return {
      user: null,
      error: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }),
    };
  }
  return { user, error: null };
}
