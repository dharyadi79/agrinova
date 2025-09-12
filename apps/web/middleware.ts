import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

// Enhanced middleware with authentication cookie validation
export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  
  // Handle /dashboard redirects for backward compatibility
  if (pathname === '/dashboard') {
    console.log('🔄 Middleware: Redirecting deprecated /dashboard to /login for proper authentication flow');
    return NextResponse.redirect(new URL('/login', request.url));
  }
  
  // Check authentication for protected dashboard routes
  if (pathname.startsWith('/dashboard/')) {
    console.log('🔍 Middleware: Checking authentication for protected route:', pathname);
    
    // Check for session cookies
    const sessionToken = request.cookies.get('session_token');
    const authSession = request.cookies.get('auth-session');
    
    if (!sessionToken && !authSession) {
      console.log('❌ Middleware: No session cookies found, redirecting to login');
      const loginUrl = new URL('/login', request.url);
      loginUrl.searchParams.set('redirect', pathname);
      return NextResponse.redirect(loginUrl);
    }
    
    console.log('✅ Middleware: Session cookies found, allowing access to:', pathname);
    return NextResponse.next();
  }
  
  // Let other requests pass through
  return NextResponse.next();
}

// Configure which paths this middleware should run on
export const config = {
  matcher: [
    // Match /dashboard specifically for backward compatibility
    '/dashboard',
    // Match all dashboard sub-routes for authentication check
    '/dashboard/(.*)',
  ],
};