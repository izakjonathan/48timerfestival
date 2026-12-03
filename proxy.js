import { NextResponse } from 'next/server';
import { editorChallenge } from './lib/editor-access.js';
import pages from './lib/pages.js';
import { eventPathPattern } from './lib/program.js';

export function proxy(request) {
  const { pathname } = request.nextUrl;
  if (pathname === '/admin' || pathname.startsWith('/admin/')) {
    return editorChallenge(request) ?? NextResponse.next();
  }
  if (!pathname.endsWith('/')) {
    const canonical = pathname + '/';
    if (Object.hasOwn(pages, canonical) || eventPathPattern.test(canonical)) {
      const url = new URL(canonical, request.url);
      url.search = request.nextUrl.search;
      return NextResponse.redirect(url, 308);
    }
  }
  return NextResponse.next();
}

export const config = { matcher: ['/admin/:path*', '/((?!api/|_next/|media/|festival-assets/|festival-media/|festival-fonts/|.*\\.).*)'] };
