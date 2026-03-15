import { createServerClient } from '@supabase/ssr'
import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'

export async function middleware(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet: { name: string; value: string; options?: object }[]) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          )
          supabaseResponse = NextResponse.next({ request })
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          )
        },
      },
    }
  )

  // IMPORTANT: do not add any logic between createServerClient
  // and getUser(). The session refresh must happen first.
  const {
    data: { user },
  } = await supabase.auth.getUser()

  // ── pathname must be declared before any route checks ────────
  const pathname = request.nextUrl.pathname

  // ── Helper: redirect while preserving session cookies ────────
  function redirect(destination: string): NextResponse {
    const url = request.nextUrl.clone()
    url.pathname = destination
    const res = NextResponse.redirect(url)
    supabaseResponse.cookies.getAll().forEach(({ name, value }) => {
      res.cookies.set(name, value)
    })
    return res
  }

  // ── Rule 1: Redirect logged-in users away from auth pages ────
  if (
    user &&
    (pathname === '/login' ||
      pathname === '/auth/login' ||
      pathname === '/')
  ) {
    return redirect('/app/today')
  }

  // ── Rule 2: Protect /app and /admin from unauthenticated users
  if (!user && (pathname.startsWith('/app') || pathname.startsWith('/admin'))) {
    return redirect('/login')
  }

  // ── Rule 3: Admin route protection ───────────────────────────
  if (pathname.startsWith('/admin') && user) {
    const { data: userData, error } = await supabase
      .from('users')
      .select('role, blocked')
      .eq('id', user.id)
      .single()

    // If DB row is missing, allow through — never assume non-admin
    if (error || userData === null) {
      return supabaseResponse
    }

    if (userData.blocked) {
      return redirect('/login')
    }

    if (userData.role !== 'admin') {
      return redirect('/app/today')
    }

    // Confirmed admin — allow through
    return supabaseResponse
  }

  return supabaseResponse
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|icons|images|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
}    
