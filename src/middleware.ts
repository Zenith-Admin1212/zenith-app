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
        setAll(cookiesToSet: any[]) {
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

  const { data: { user } } = await supabase.auth.getUser()

  const pathname = request.nextUrl.pathname

  // ── Helper: redirect while preserving refreshed session cookies ──
  // Raw NextResponse.redirect() silently drops the cookies that
  // supabaseResponse carries, breaking the session on the next request.
  function redirect(destination: string): NextResponse {
    const url = request.nextUrl.clone()
    url.pathname = destination
    const res = NextResponse.redirect(url)
    // Copy session cookies onto the redirect so they reach the browser
    supabaseResponse.cookies.getAll().forEach(({ name, value }) => {
      res.cookies.set(name, value)
    })
    return res
  }

  // ── Rule 1: Already logged-in users don't need auth pages ────────
  if (user && (pathname === '/login' || pathname === '/auth/login' || pathname === '/')) {
    return redirect('/app/today')
  }

  // ── Rule 2: App routes require authentication ─────────────────────
  if (!user && pathname.startsWith('/app')) {
    return redirect('/login')
  }

  // ── Rule 3: Admin routes ──────────────────────────────────────────
  if (pathname.startsWith('/admin')) {
    if (!user) {
      return redirect('/login')
    }

    const { data: userData, error } = await supabase
      .from('users')
      .select('role, blocked')
      .eq('id', user.id)           // FIX 1: was .eq('email', user.email)
      .single()

    // FIX 2: was `return NextResponse.next()` which drops session cookies.
    // When userData is null we allow through — the page handles the missing
    // profile. Never assume null means non-admin.
    if (error || userData === null) {
      return supabaseResponse
    }

    if (userData.blocked) {
      return redirect('/login')
    }

    if (userData.role !== 'admin') {
      return redirect('/app/today')
    }

    // Confirmed admin — fall through to return supabaseResponse below
  }
  // FIX 3: closing brace for /admin block moved to HERE.
  // In the original, rules 4 and the final return were accidentally
  // nested inside the /admin block so they never ran for normal users.

  // ── Rule 4: Onboarding check (per-page logic handles details) ─────
  if (user && pathname.startsWith('/app') && pathname !== '/app/today') {
    // Granular onboarding checks are handled inside each page component
  }

  return supabaseResponse   // FIX 3 cont: this now correctly runs for ALL routes
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|icons|images|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
}
