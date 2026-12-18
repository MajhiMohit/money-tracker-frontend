import React, { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { api, type UserProfile } from '../lib/api'

interface WorkspaceContextValue {
  user: UserProfile | null
  loading: boolean
  refreshUser: () => Promise<void>
}

const WorkspaceContext = createContext<WorkspaceContextValue | undefined>(undefined)

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null)
  const [loading, setLoading] = useState(true)

  const refreshUser = useCallback(async () => {
    try {
      const profile = await api.settings.get()
      setUser(profile)
    } catch {
      setUser(null)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    refreshUser()
  }, [refreshUser])

  return (
    <WorkspaceContext.Provider value={{ user, loading, refreshUser }}>
      {children}
    </WorkspaceContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(WorkspaceContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
