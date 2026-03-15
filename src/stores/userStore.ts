import { create } from 'zustand'
import type { User } from '@/types'

interface UserState {
  user: User | null
  isLoading: boolean
  isInitialized: boolean
  setUser: (user: User | null) => void
  setLoading: (loading: boolean) => void
  setInitialized: (initialized: boolean) => void
  updateUser: (updates: Partial<User>) => void
  clearUser: () => void
}

export const useUserStore = create<UserState>((set) => ({
  user: null,
  isLoading: false,       // ← was true. Let useAuth own this flag.
  isInitialized: false,

  setUser: (user) => set({ user }),
  setLoading: (isLoading) => set({ isLoading }),
  setInitialized: (isInitialized) => set({ isInitialized }),

  updateUser: (updates) =>
    set((state) => ({
      user: state.user ? { ...state.user, ...updates } : null,
    })),

  // Do NOT reset isInitialized on clearUser.
  // isInitialized means "auth was checked at least once" — stays
  // true even after sign-out, preventing re-entry into the loader.
  clearUser: () => set({ user: null }),
}))
