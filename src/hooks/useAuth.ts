'use client'

import { useEffect, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase/client'
import { useUserStore } from '@/stores/userStore'
import { useThemeStore } from '@/stores/themeStore'
import { getUserProfile } from '@/services/authService'
import type { ThemeId } from '@/types'

export function useAuth() {
  const router = useRouter()
  const { setUser, setLoading, setInitialized, clearUser } = useUserStore()
  const { setTheme } = useThemeStore()
  const mountedRef = useRef(true)

  useEffect(() => {
    mountedRef.current = true

    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event, session) => {
        if (!mountedRef.current) return

        if (
          event === 'SIGNED_IN' ||
          event === 'INITIAL_SESSION' ||
          event === 'TOKEN_REFRESHED'
        ) {
          if (session?.user) {
            try {
              const profile = await getUserProfile(session.user.id)
              if (mountedRef.current && profile) {
                setUser(profile)
                if (profile.active_theme) {
                  setTheme(profile.active_theme as ThemeId)
                  document.documentElement.setAttribute(
                    'data-theme',
                    profile.active_theme
                  )
                }
              }
            } catch (err) {
              console.error('[ZENITH] loadUser error:', err)
            }
          }
          // Always finalize — with or without profile
          if (mountedRef.current) {
            setLoading(false)
            setInitialized(true)
          }
        }

        if (event === 'SIGNED_OUT') {
          if (mountedRef.current) {
            clearUser()
            setLoading(false)
            setInitialized(true)
            router.push('/login')
          }
        }
      }
    )

    return () => {
      mountedRef.current = false
      subscription.unsubscribe()
    }
  }, [setUser, setLoading, setInitialized, clearUser, setTheme, router])

  return {
    user: useUserStore((s) => s.user),
    isLoading: useUserStore((s) => s.isLoading),
  }
}
