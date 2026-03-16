'use client'

import { useEffect, useCallback, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase/client'
import { useUserStore } from '@/stores/userStore'
import { useThemeStore } from '@/stores/themeStore'
import { getUserProfile } from '@/services/authService'
import type { ThemeId } from '@/types'

export function useAuth() {
  const router = useRouter()
  const { user, setUser, setLoading, setInitialized, clearUser } = useUserStore()
  const { setTheme } = useThemeStore()
  const mountedRef = useRef(true)

  const loadUser = useCallback(async (userId: string): Promise<boolean> => {
    try {
      const profile = await getUserProfile(userId)
      if (!mountedRef.current) return false
      console.log('[ZENITH] loadUser result:', profile?.id ?? 'NULL')
if (profile) {
  setUser(profile)
        if (profile.active_theme) {
          setTheme(profile.active_theme as ThemeId)
          document.documentElement.setAttribute('data-theme', profile.active_theme)
        }
        return true
      }
      return false
    } catch (err) {
      console.error('[useAuth] Failed to load user profile:', err)
      return false
    }
  }, [setUser, setTheme])

  useEffect(() => {
    mountedRef.current = true

    // ── Single init path ──────────────────────────────────────────
    // ONLY init() handles the initial session on mount.
    // onAuthStateChange does NOT handle INITIAL_SESSION.
    // Both running simultaneously caused setLoading(true) to fire
    // from the event handler AFTER init() had already set it false,
    // leaving the dot loader permanently stuck.
    async function init() {
  setLoading(true)
  try {
    const { data: { session } } = await supabase.auth.getSession()
    if (session?.user && mountedRef.current) {
      // Retry up to 3 times — session cookie may not be ready on first refresh
      let profile = null
      for (let i = 0; i < 3; i++) {
        profile = await getUserProfile(session.user.id)
        if (profile) break
        await new Promise(r => setTimeout(r, 500))
      }
      if (profile && mountedRef.current) {
        setUser(profile)
        if (profile.active_theme) {
          setTheme(profile.active_theme as ThemeId)
          document.documentElement.setAttribute('data-theme', profile.active_theme)
        }
      }
    }
  } catch (err) {
    console.error('[ZENITH] init error:', err)
  } finally {
    if (mountedRef.current) {
      setLoading(false)
      setInitialized(true)
    }
  }
    }
    init()

    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event, session) => {
        if (!mountedRef.current) return

        // INITIAL_SESSION intentionally excluded — init() handles it.
        // Including it here caused the double-load race condition.
        if (event === 'SIGNED_IN' && session?.user) {
          setLoading(true)
          try {
            await loadUser(session.user.id)
          } finally {
            // always runs — even if loadUser throws
            if (mountedRef.current) {
              setLoading(false)
              setInitialized(true)
            }
          }
        }

        if (event === 'SIGNED_OUT') {
          clearUser()
          setInitialized(true)
          router.push('/login')
        }

        if (event === 'TOKEN_REFRESHED' && session?.user) {
          // Silent refresh — no loading state change
          await loadUser(session.user.id)
        }

        if (event === 'USER_UPDATED' && session?.user) {
          await loadUser(session.user.id)
        }
      }
    )

    return () => {
      mountedRef.current = false
      subscription.unsubscribe()
    }
  }, [loadUser, setLoading, setInitialized, clearUser, router])

  return { user, isLoading: useUserStore((s) => s.isLoading) }
}
