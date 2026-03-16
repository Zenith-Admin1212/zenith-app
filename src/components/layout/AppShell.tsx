 'use client'

import { useAuth } from '@/hooks/useAuth'
import { useUserStore } from '@/stores/userStore'
import { useXPStore } from '@/stores/xpStore'
import { useStreakStore } from '@/stores/streakStore'
import { useEffect, useState } from 'react'
import { BottomNav }           from './BottomNav'
import { SideMenu }            from './SideMenu'
import { TopBar }              from './TopBar'
import { NotificationPanel }   from './NotificationPanel'
import { ThemeParticles }      from '@/components/themes/ThemeParticles'
import { GlobalModalLayer }    from '@/components/animations/GlobalModalLayer'
import { XPFloatOverlay }      from '@/components/animations/XPFloatOverlay'
import { PWAInstallPrompt }    from '@/components/pwa/PWAInstallPrompt'
import { SplashScreen }        from '@/features/splash/components/SplashScreen'

interface AppShellProps {
  children: React.ReactNode
  showTopBar?: boolean
  topBarTitle?: string
}

function useStoreSync() {
  const { user } = useUserStore()
  const { setXP, setWeeklyXP, setMonthlyXP } = useXPStore()
  const { setStreak, setLongestStreak, setLastCheckinDate, setShields } = useStreakStore()

  useEffect(() => {
    if (!user) return
    setXP(user.xp ?? 0)
    setWeeklyXP(user.weekly_xp ?? 0)
    setMonthlyXP(user.monthly_xp ?? 0)
    setStreak(user.streak ?? 0)
    setLongestStreak(user.longest_streak ?? 0)
    setLastCheckinDate(user.last_checkin_date ?? null)
    setShields(user.monthly_shields_remaining ?? 3)
  }, [user, setXP, setWeeklyXP, setMonthlyXP, setStreak, setLongestStreak, setLastCheckinDate, setShields])
}

export function AppShell({ children, showTopBar = true, topBarTitle }: AppShellProps) {
  useAuth()  // initialises session — results read from store below
  const { user, isInitialized } = useUserStore()
  const [splashDone, setSplashDone] = useState(false)

  useStoreSync()

  // ── Splash screen ──────────────────────────────────────────────
  // Runs while auth initialises in the background.
  // onDone polls until isInitialized is true before dismissing —
  // this prevents splash → dot loader → app (the old 3-step flash).
  if (!splashDone) {
    return (
      <div style={{ background: 'var(--color-bg)', minHeight: '100vh' }}>
        <SplashScreen
          onDone={() => {
            // If auth already resolved, dismiss immediately.
            // Otherwise poll every 50ms until isInitialized is true.
            if (useUserStore.getState().isInitialized) {
              setSplashDone(true)
            } else {
              const id = setInterval(() => {
                if (useUserStore.getState().isInitialized) {
                  clearInterval(id)
                  setSplashDone(true)
                }
              }, 50)
            }
          }}
        />
      </div>
    )
  }

  // ── Gate on isInitialized ONLY — never on isLoading ───────────
  // isLoading can flip back to true at any time (token refresh,
  // re-fetch) and must never block the main render after the first
  // auth check has completed.
  if (!isInitialized) {
    return (
      <div
        className="fixed inset-0 flex items-center justify-center"
        style={{ background: 'var(--color-bg)' }}
      >
        <div
          className="w-1.5 h-1.5 rounded-full animate-pulse"
          style={{ background: 'var(--color-primary)', boxShadow: 'var(--glow-sm)' }}
        />
      </div>
    )
  }

  // ── Not authenticated — middleware handles redirect ────────────
 if (!user) {
  // Session exists but profile not loaded yet — retry once
  setTimeout(() => {
    window.location.reload()
  }, 1500)
  return (
    <div
      className="fixed inset-0 flex items-center justify-center"
      style={{ background: 'var(--color-bg)' }}
    >
      <div
        className="w-1.5 h-1.5 rounded-full animate-pulse"
        style={{ background: 'var(--color-primary)', boxShadow: 'var(--glow-sm)' }}
      />
    </div>
  )
 }

  return (
    <div
      className="relative min-h-screen"
      style={{ background: 'var(--color-bg)' }}
    >
      <ThemeParticles />
      <div
        className="relative z-10 flex flex-col"
        style={{
          minHeight: '100vh',
          paddingBottom: 'calc(64px + env(safe-area-inset-bottom))',
        }}
      >
        {showTopBar && <TopBar title={topBarTitle} />}
        <main className="flex-1">
          {children}
        </main>
      </div>
      <BottomNav />
      <SideMenu />
      <NotificationPanel />
      <GlobalModalLayer />
      <XPFloatOverlay />
      <PWAInstallPrompt />
    </div>
  )
}       
