import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';

const CONTENT_TYPES: Record<string, string> = {
  pdf: 'application/pdf',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  gif: 'image/gif',
};

/**
 * Proxies a Cloudinary document (PDF, Word, or image) to the browser.
 * If direct CDN delivery returns 401/403 (e.g. when Cloudinary blocks public PDF delivery),
 * automatically falls back to Cloudinary's signed download endpoint server-side.
 */
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const directUrl = searchParams.get('url') || '';
  const publicId = searchParams.get('publicId') || '';
  const resourceTypeParam = searchParams.get('resourceType') || 'raw';
  const resourceType =
    resourceTypeParam === 'image' ? 'image' : resourceTypeParam === 'video' ? 'video' : 'raw';
  const format = (searchParams.get('format') || 'pdf').toLowerCase();
  const docName = searchParams.get('name') || 'document';
  const asDownload = searchParams.get('download') === '1';

  if (!publicId || !publicId.startsWith('ormakoodu/')) {
    return NextResponse.json({ error: 'Invalid document publicId' }, { status: 400 });
  }

  let upstreamRes: Response | null = null;

  // 1. Try direct Cloudinary URL first (only if it is a valid res.cloudinary.com URL)
  if (directUrl.startsWith('https://res.cloudinary.com/')) {
    try {
      const res = await fetch(directUrl);
      if (res.ok) {
        upstreamRes = res;
      }
    } catch {
      // Fall through to signed download
    }
  }

  // 2. Fallback to Cloudinary's signed /download endpoint if direct delivery returned 401/403
  if (!upstreamRes) {
    const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
    const apiKey = process.env.CLOUDINARY_API_KEY;
    const apiSecret = process.env.CLOUDINARY_API_SECRET;

    if (!cloudName || !apiKey || !apiSecret) {
      return NextResponse.json(
        { error: 'Cloudinary is not configured on the server' },
        { status: 500 }
      );
    }

    const timestamp = Math.round(Date.now() / 1000);
    const paramsToSign = `public_id=${publicId}&timestamp=${timestamp}&type=upload`;
    const signature = crypto
      .createHash('sha1')
      .update(paramsToSign + apiSecret)
      .digest('hex');

    const signedUrl =
      `https://api.cloudinary.com/v1_1/${cloudName}/${resourceType}/download` +
      `?api_key=${encodeURIComponent(apiKey)}` +
      `&public_id=${encodeURIComponent(publicId)}` +
      `&timestamp=${timestamp}` +
      `&type=upload` +
      `&signature=${signature}`;

    const signedRes = await fetch(signedUrl);
    if (!signedRes.ok) {
      const errText = await signedRes.text().catch(() => '');
      return NextResponse.json(
        { error: `Failed to fetch document from Cloudinary (${signedRes.status}): ${errText}` },
        { status: signedRes.status === 401 ? 502 : signedRes.status }
      );
    }
    upstreamRes = signedRes;
  }

  const safeBaseName = docName.replace(/[^a-z0-9-_]+/gi, '_') || 'document';
  const fileName = safeBaseName.toLowerCase().endsWith(`.${format}`)
    ? safeBaseName
    : `${safeBaseName}.${format}`;

  const contentType =
    CONTENT_TYPES[format] ||
    upstreamRes.headers.get('content-type') ||
    'application/octet-stream';

  const arrayBuffer = await upstreamRes.arrayBuffer();

  return new NextResponse(arrayBuffer, {
    status: 200,
    headers: {
      'Content-Type': contentType,
      'Content-Disposition': `${asDownload ? 'attachment' : 'inline'}; filename="${fileName}"`,
      'Cache-Control': 'private, max-age=300',
    },
  });
}

