import { createHash, timingSafeEqual } from 'node:crypto';

const digest = value => createHash('sha256').update(value).digest();

export function editorChallenge(request, password = process.env.FESTIVAL_EDITOR_PASSWORD) {
  if (!password) return null;
  const authorization = request.headers.get('authorization') ?? '';
  const token = /^Basic ([A-Za-z0-9+/=]+)$/i.exec(authorization)?.[1];
  if (token && timingSafeEqual(digest(Buffer.from(token, 'base64')), digest('editor:' + password))) return null;

  return new Response('Editor sign-in required.', {
    status: 401,
    headers: {
      'WWW-Authenticate': 'Basic realm="48 Timer Festival editor", charset="UTF-8"',
      'Cache-Control': 'private, no-store',
      'X-Robots-Tag': 'noindex, nofollow',
    },
  });
}
