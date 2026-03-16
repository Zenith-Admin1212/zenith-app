  'use client'

import { useAuth } from '@/hooks/useAuth'
import { useUserStore } from '@/stores/userStore'
import { useXPStore } from '@/stores/xpStore'
import { useStreakStore } from '@/stores/streakStore'
import { useEffect } from 'react'
import { BottomNav }        from './BottomNav'
import { SideMenu }         from './SideMenu'
import { TopBar }           from './TopBar'
import { NotificationPanel } from './NotificationPanel'
import { ThemeParticles }   from '@/components/themes/ThemeParticles'
import { GlobalModalLayer } from '@/components/animations/GlobalModalLayer'
import { XPFloatOverlay }   from '@/components/animations/XPFloatOverlay'
import { PWAInstallPrompt } from '@/components/pwa/PWAInstallPrompt'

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
  }, [user, setXP, setWeeklyXP, setMonthlyXP, setStreak,
      setLongestStreak, setLastCheckinDate, setShields])
}

export function AppShell({
  children,
  showTopBar = true,
  topBarTitle,
}: AppShellProps) {
  const { isLoading } = useAuth()
  const { user, isInitialized } = useUserStore()

  useStoreSync()

  // Show loading dot while auth initializes
  if (!isInitialized || isLoading) {
    return (
      <div
        className="fixed inset-0 flex items-center justify-center"
        style={{ background: '#04040a' }}
      >
        <div
          className="w-2 h-2 rounded-full animate-pulse"
          style={{ background: '#00f5ff' }}
        />
      </div>
    )
  }

  // Not logged in — middleware will redirect
  if (!user) {
    return (
      <div
        className="fixed inset-0 flex items-center justify-center"
        style={{ background: '#04040a' }}
      >
        <div
          className="w-2 h-2 rounded-full animate-pulse"
          style={{ background: '#00f5ff' }}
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
        <main className="flex-1">{children}</main>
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
