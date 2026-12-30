import { NextRequest, NextResponse } from 'next/server';
import { requireApiUser } from '@/lib/server-auth';
import { createDownloadUrl, createUploadUrl } from '@/lib/s3';

function slugifyFilename(name: string): string {
  const lastDot = name.lastIndexOf('.');
  const ext = lastDot >= 0 ? name.slice(lastDot) : '';
  const base = (lastDot >= 0 ? name.slice(0, lastDot) : name)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 50);
  return `${base || 'file'}${ext}`;
}

export async function POST(req: NextRequest) {
  const { user, error } = await requireApiUser(req.headers);
  if (error) return error;

  try {
    const { filename, contentType } = await req.json();
    if (!filename || typeof filename !== 'string') {
      return NextResponse.json({ error: 'filename required' }, { status: 400 });
    }

    const key = `${user.id}/${Date.now()}-${slugifyFilename(filename)}`;
    const uploadUrl = await createUploadUrl(key, contentType || 'application/octet-stream');
    return NextResponse.json({ path: key, uploadUrl });
  } catch (err) {
    console.error('POST /api/recipes/files error:', err);
    return NextResponse.json({ error: 'Failed to create upload URL' }, { status: 500 });
  }
}

export async function GET(req: NextRequest) {
  const { user, error } = await requireApiUser(req.headers);
  if (error) return error;

  const path = req.nextUrl.searchParams.get('path');
  const expiresIn = Number(req.nextUrl.searchParams.get('expiresIn') || 3600);

  if (!path || !path.startsWith(`${user.id}/`)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  try {
    const url = await createDownloadUrl(path, Math.min(Math.max(expiresIn, 60), 86400));
    return NextResponse.json({ url });
  } catch (err) {
    console.error('GET /api/recipes/files error:', err);
    return NextResponse.json({ error: 'Failed to sign file URL' }, { status: 500 });
  }
}
